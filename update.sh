#!/usr/bin/env bash
set -Eeuo pipefail

# ConnectFourGame deployment update script.
# Updates the repository to a verified branch/commit, builds the static bundle
# in an ephemeral Docker container, verifies the output, and publishes dist/.

readonly BUILD_IMAGE="node:24-bookworm"

SCRIPT_DIR=""
PROJECT_ROOT=""
DIST_DIR=""
TARGET_BRANCH=""
TARGET_COMMIT=""
CURRENT_STAGE="initialization"
RUN_TMP_DIR=""
BACKUP_DIR=""
KEEP_BACKUP_ON_EXIT=0
CONTAINER_NAME=""
CONTAINER_STARTED=0
CLEANUP_DONE=0

usage() {
  cat >&2 <<'EOF'
Usage: ./update.sh --branch <branch-name> --commit <full-commit-hash>

Required arguments:
  --branch <name>    Target Git branch name in origin (refs/heads/<name>)
  --commit <hash>    Expected full commit hash (40 hex chars for sha1, 64 for sha256)
EOF
}

log_step() {
  printf '==> %s\n' "$1"
}

log_ok() {
  printf '✓ %s\n' "$1"
}

log_err() {
  printf '✗ [%s] %s\n' "$CURRENT_STAGE" "$1" >&2
}

fail() {
  local message="$1"
  local code="${2:-1}"
  log_err "${message} (exit code: ${code})"
  exit "$code"
}

on_err() {
  local exit_code=$?
  local line_no="${1:-unknown}"
  log_err "Unexpected command failure at line ${line_no} (exit code: ${exit_code})"
  exit "$exit_code"
}

cleanup() {
  local exit_code=$?
  if (( CLEANUP_DONE )); then
    return "$exit_code"
  fi
  CLEANUP_DONE=1

  if (( CONTAINER_STARTED )) && [[ -n "$CONTAINER_NAME" ]] && command -v docker >/dev/null 2>&1; then
    docker rm -f "$CONTAINER_NAME" >/dev/null 2>&1 || true
  fi

  if [[ -n "$RUN_TMP_DIR" && -d "$RUN_TMP_DIR" ]]; then
    rm -rf "$RUN_TMP_DIR" || true
  fi

  if (( ! KEEP_BACKUP_ON_EXIT )) && [[ -n "$BACKUP_DIR" && -d "$BACKUP_DIR" ]]; then
    rm -rf "$BACKUP_DIR" || true
  fi

  return "$exit_code"
}

on_signal() {
  local sig="$1"
  local code="$2"
  log_err "Interrupted by signal ${sig}"
  cleanup || true
  exit "$code"
}

to_lower() {
  printf '%s' "$1" | tr '[:upper:]' '[:lower:]'
}

resolve_path() {
  local path="$1"
  if command -v realpath >/dev/null 2>&1; then
    realpath "$path" 2>/dev/null || return 1
  elif command -v readlink >/dev/null 2>&1; then
    readlink -f "$path" 2>/dev/null || return 1
  else
    return 1
  fi
}

check_no_escaping_symlinks() {
  local dir="$1"
  local canon_dir="$2"
  local link=""
  local target=""

  while IFS= read -r -d '' link; do
    if ! target="$(resolve_path "$link")"; then
      log_err "Broken or unresolvable symlink detected: ${link}"
      return 1
    fi
    if [[ "$target" != "$canon_dir" && "$target" != "${canon_dir}/"* ]]; then
      log_err "Symlink escapes allowed directory: ${link} -> ${target}"
      return 1
    fi
  done < <(find "$dir" -type l -print0)

  return 0
}

parse_args() {
  CURRENT_STAGE="argument validation"
  local branch_seen=0
  local commit_seen=0

  if (( $# == 0 )); then
    log_err "Missing required arguments --branch and --commit."
    usage
    exit 2
  fi

  while (( $# > 0 )); do
    case "$1" in
      --branch)
        if (( branch_seen )); then
          log_err "Duplicate argument: --branch"
          usage
          exit 2
        fi
        if (( $# < 2 )); then
          log_err "Missing value for --branch"
          usage
          exit 2
        fi
        if [[ -z "$2" ]]; then
          log_err "Empty value for --branch"
          usage
          exit 2
        fi
        TARGET_BRANCH="$2"
        branch_seen=1
        shift 2
        ;;
      --branch=*)
        if (( branch_seen )); then
          log_err "Duplicate argument: --branch"
          usage
          exit 2
        fi
        TARGET_BRANCH="${1#--branch=}"
        if [[ -z "$TARGET_BRANCH" ]]; then
          log_err "Empty value for --branch"
          usage
          exit 2
        fi
        branch_seen=1
        shift
        ;;
      --commit)
        if (( commit_seen )); then
          log_err "Duplicate argument: --commit"
          usage
          exit 2
        fi
        if (( $# < 2 )); then
          log_err "Missing value for --commit"
          usage
          exit 2
        fi
        if [[ -z "$2" ]]; then
          log_err "Empty value for --commit"
          usage
          exit 2
        fi
        TARGET_COMMIT="$2"
        commit_seen=1
        shift 2
        ;;
      --commit=*)
        if (( commit_seen )); then
          log_err "Duplicate argument: --commit"
          usage
          exit 2
        fi
        TARGET_COMMIT="${1#--commit=}"
        if [[ -z "$TARGET_COMMIT" ]]; then
          log_err "Empty value for --commit"
          usage
          exit 2
        fi
        commit_seen=1
        shift
        ;;
      *)
        log_err "Unknown or unexpected argument: $1"
        usage
        exit 2
        ;;
    esac
  done

  if (( ! branch_seen || ! commit_seen )); then
    log_err "Both --branch and --commit are required."
    usage
    exit 2
  fi

  if ! command -v git >/dev/null 2>&1; then
    fail "git is not installed or not in PATH." 127
  fi

  if ! git -C "$PROJECT_ROOT" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    fail "Project root is not a Git working tree: ${PROJECT_ROOT}" 1
  fi

  if [[ "$TARGET_BRANCH" == -* ]] || \
     ! git -C "$PROJECT_ROOT" check-ref-format --branch "$TARGET_BRANCH" >/dev/null 2>&1 || \
     ! git -C "$PROJECT_ROOT" check-ref-format "refs/heads/${TARGET_BRANCH}" >/dev/null 2>&1; then
    log_err "Invalid Git branch name: ${TARGET_BRANCH}"
    usage
    exit 2
  fi

  local object_format="sha1"
  object_format="$(git -C "$PROJECT_ROOT" rev-parse --show-object-format 2>/dev/null || echo "sha1")"
  local expected_len=40
  if [[ "$object_format" == "sha256" ]]; then
    expected_len=64
  elif [[ "$object_format" != "sha1" ]]; then
    fail "Unsupported Git object format: ${object_format}" 1
  fi

  if [[ ! "$TARGET_COMMIT" =~ ^[0-9a-fA-F]+$ ]] || (( ${#TARGET_COMMIT} != expected_len )); then
    log_err "Invalid --commit hash: expected ${expected_len} hexadecimal characters (${object_format}), got '${TARGET_COMMIT}'"
    usage
    exit 2
  fi

  TARGET_COMMIT="$(to_lower "$TARGET_COMMIT")"
  log_ok "Arguments validated (branch=${TARGET_BRANCH}, commit=${TARGET_COMMIT})"
}

update_git_to_verified_commit() {
  CURRENT_STAGE="git fetch and verification"
  log_step "Fetching refs/heads/${TARGET_BRANCH} from origin"

  if ! git -C "$PROJECT_ROOT" remote get-url origin >/dev/null 2>&1; then
    fail "Git remote 'origin' is not configured." 1
  fi

  local rc=0
  git -C "$PROJECT_ROOT" fetch --no-tags origin "refs/heads/${TARGET_BRANCH}" || rc=$?
  if (( rc != 0 )); then
    fail "Failed to fetch refs/heads/${TARGET_BRANCH} from origin." "$rc"
  fi

  local fetched_commit=""
  fetched_commit="$(git -C "$PROJECT_ROOT" rev-parse --verify "FETCH_HEAD^{commit}" 2>/dev/null)" || rc=$?
  if (( rc != 0 )) || [[ -z "$fetched_commit" ]]; then
    fail "Failed to resolve fetched commit for refs/heads/${TARGET_BRANCH}." "${rc:-1}"
  fi
  fetched_commit="$(to_lower "$fetched_commit")"

  if [[ "$fetched_commit" != "$TARGET_COMMIT" ]]; then
    fail "Remote branch origin/${TARGET_BRANCH} points to ${fetched_commit}, expected ${TARGET_COMMIT}. Stopping without modifying HEAD, working tree, or dist." 1
  fi
  log_ok "Verified origin/${TARGET_BRANCH} matches ${TARGET_COMMIT}"

  CURRENT_STAGE="git branch update"
  local current_branch=""
  current_branch="$(git -C "$PROJECT_ROOT" symbolic-ref --quiet --short HEAD 2>/dev/null || true)"
  local current_head=""
  current_head="$(git -C "$PROJECT_ROOT" rev-parse --verify "HEAD^{commit}" 2>/dev/null || true)"
  current_head="$(to_lower "$current_head")"

  if [[ "$current_branch" == "$TARGET_BRANCH" && "$current_head" == "$TARGET_COMMIT" ]]; then
    log_ok "Repository already on ${TARGET_BRANCH} at ${TARGET_COMMIT} (continuing with build and verification)"
  elif [[ "$current_branch" == "$TARGET_BRANCH" ]]; then
    if ! git -C "$PROJECT_ROOT" merge-base --is-ancestor "$current_head" "$TARGET_COMMIT" >/dev/null 2>&1; then
      fail "Local branch '${TARGET_BRANCH}' at ${current_head} has diverged from ${TARGET_COMMIT}. Refusing to discard local commits." 1
    fi
    log_step "Fast-forwarding ${TARGET_BRANCH} to ${TARGET_COMMIT}"
    rc=0
    git -C "$PROJECT_ROOT" merge --ff-only "$TARGET_COMMIT" || rc=$?
    if (( rc != 0 )); then
      fail "Failed to fast-forward '${TARGET_BRANCH}' to ${TARGET_COMMIT} (local changes may conflict)." "$rc"
    fi
  else
    if git -C "$PROJECT_ROOT" show-ref --verify --quiet "refs/heads/${TARGET_BRANCH}"; then
      local local_branch_commit=""
      local_branch_commit="$(git -C "$PROJECT_ROOT" rev-parse --verify "refs/heads/${TARGET_BRANCH}^{commit}")"
      local_branch_commit="$(to_lower "$local_branch_commit")"

      if [[ "$local_branch_commit" == "$TARGET_COMMIT" ]]; then
        log_step "Switching to ${TARGET_BRANCH} at ${TARGET_COMMIT}"
        rc=0
        git -C "$PROJECT_ROOT" checkout "$TARGET_BRANCH" || rc=$?
        if (( rc != 0 )); then
          fail "Failed to switch to branch '${TARGET_BRANCH}' (local changes may conflict)." "$rc"
        fi
      else
        if ! git -C "$PROJECT_ROOT" merge-base --is-ancestor "$local_branch_commit" "$TARGET_COMMIT" >/dev/null 2>&1; then
          fail "Local branch '${TARGET_BRANCH}' at ${local_branch_commit} has diverged from ${TARGET_COMMIT}. Refusing to discard local commits." 1
        fi
        log_step "Switching to and fast-forwarding ${TARGET_BRANCH} to ${TARGET_COMMIT}"
        rc=0
        git -C "$PROJECT_ROOT" checkout -B "$TARGET_BRANCH" "$TARGET_COMMIT" || rc=$?
        if (( rc != 0 )); then
          fail "Failed to switch and fast-forward '${TARGET_BRANCH}' to ${TARGET_COMMIT} (local changes may conflict)." "$rc"
        fi
      fi
    else
      log_step "Creating local branch ${TARGET_BRANCH} at ${TARGET_COMMIT}"
      rc=0
      git -C "$PROJECT_ROOT" checkout -b "$TARGET_BRANCH" "$TARGET_COMMIT" || rc=$?
      if (( rc != 0 )); then
        fail "Failed to create and switch to branch '${TARGET_BRANCH}' (local changes may conflict)." "$rc"
      fi
    fi
  fi

  git -C "$PROJECT_ROOT" update-ref "refs/remotes/origin/${TARGET_BRANCH}" "$TARGET_COMMIT" || true

  local verified_branch=""
  verified_branch="$(git -C "$PROJECT_ROOT" symbolic-ref --quiet --short HEAD 2>/dev/null || true)"
  local verified_head=""
  verified_head="$(git -C "$PROJECT_ROOT" rev-parse --verify "HEAD^{commit}" 2>/dev/null || true)"
  verified_head="$(to_lower "$verified_head")"

  if [[ "$verified_branch" != "$TARGET_BRANCH" || "$verified_head" != "$TARGET_COMMIT" ]]; then
    fail "Post-update Git state mismatch: branch='${verified_branch}', HEAD='${verified_head}', expected branch='${TARGET_BRANCH}', commit='${TARGET_COMMIT}'." 1
  fi

  log_ok "Git working tree verified on ${verified_branch} (${verified_head})"
}

check_docker() {
  CURRENT_STAGE="docker availability check"
  log_step "Checking Docker CLI and daemon"

  if ! command -v docker >/dev/null 2>&1; then
    fail "Docker CLI is not installed or not in PATH." 127
  fi

  local rc=0
  docker info >/dev/null || rc=$?
  if (( rc != 0 )); then
    fail "Docker daemon is not reachable or current user lacks permissions." "$rc"
  fi

  log_ok "Docker CLI and daemon are available"
}

prepare_build_context() {
  CURRENT_STAGE="build context preparation"
  log_step "Preparing isolated build context from commit ${TARGET_COMMIT}"

  RUN_TMP_DIR="$(mktemp -d "${PROJECT_ROOT}/.update-tmp.XXXXXX")"
  local build_src_dir="${RUN_TMP_DIR}/src"
  local build_out_dir="${RUN_TMP_DIR}/out"
  mkdir -p "$build_src_dir" "$build_out_dir"

  local -a required_paths=("package.json" "package-lock.json" "index.html" "src")
  local -a build_paths=()
  local entry=""

  local -a root_entries=()
  while IFS= read -r entry; do
    [[ -n "$entry" ]] && root_entries+=("$entry")
  done < <(git -C "$PROJECT_ROOT" ls-tree --name-only "$TARGET_COMMIT")

  local req=""
  for req in "${required_paths[@]}"; do
    local found=0
    for entry in "${root_entries[@]}"; do
      if [[ "$entry" == "$req" ]]; then
        found=1
        break
      fi
    done
    if (( ! found )); then
      fail "Required build path '${req}' is missing from commit ${TARGET_COMMIT}." 1
    fi
    build_paths+=("$req")
  done

  for entry in "${root_entries[@]}"; do
    case "$entry" in
      public|tsconfig.json|tsconfig.*.json|vite.config.*|postcss.config.*|tailwind.config.*|*.d.ts)
        build_paths+=("$entry")
        ;;
    esac
  done

  local rc=0
  (
    set -o pipefail
    git -C "$PROJECT_ROOT" archive --format=tar "$TARGET_COMMIT" -- "${build_paths[@]}" | tar -xf - -C "$build_src_dir"
  ) || rc=$?
  if (( rc != 0 )); then
    fail "Failed to export build files from commit ${TARGET_COMMIT}." "$rc"
  fi

  local canon_src=""
  canon_src="$(resolve_path "$build_src_dir")" || fail "Failed to resolve build source directory." 1
  if ! check_no_escaping_symlinks "$build_src_dir" "$canon_src"; then
    fail "Build context contains disallowed symlinks." 1
  fi

  log_ok "Isolated build context prepared (${#build_paths[@]} top-level entries)"
}

build_in_docker() {
  CURRENT_STAGE="docker build"
  local build_src_dir="${RUN_TMP_DIR}/src"
  local build_out_dir="${RUN_TMP_DIR}/out"

  CONTAINER_NAME="connect-four-build-$$-$(date +%s)"
  local -a docker_args=(
    run --rm
    --name "$CONTAINER_NAME"
    -v "${build_src_dir}:/src:ro"
    -v "${build_out_dir}:/out:rw"
    -e "HOME=/tmp/npm-home"
    -e "npm_config_cache=/tmp/npm-cache"
  )

  if command -v id >/dev/null 2>&1; then
    docker_args+=(-u "$(id -u):$(id -g)")
  fi

  if [[ -n "${VITE_STATIC_BASE_URL:-}" ]]; then
    docker_args+=(-e "VITE_STATIC_BASE_URL=${VITE_STATIC_BASE_URL}")
  fi

  local container_cmd='
set -eu
mkdir -p /tmp/work /tmp/npm-home /tmp/npm-cache
cp -a /src/. /tmp/work/
cd /tmp/work
npm ci --include=dev
npm run build
if [ ! -d /tmp/work/dist ]; then
  echo "Build did not produce /tmp/work/dist" >&2
  exit 1
fi
cp -a /tmp/work/dist/. /out/
'

  log_step "Building application in Docker (${BUILD_IMAGE})"
  CONTAINER_STARTED=1
  local rc=0
  docker "${docker_args[@]}" "$BUILD_IMAGE" sh -c "$container_cmd" || rc=$?
  CONTAINER_STARTED=0

  if (( rc != 0 )); then
    fail "Docker build failed inside ${BUILD_IMAGE}." "$rc"
  fi

  log_ok "Docker build completed"
}

map_asset_url_to_relpath() {
  local raw_url="$1"
  local base_url="${VITE_STATIC_BASE_URL:-/}"
  local url="$raw_url"

  # Strip query string and fragment
  url="${url%%\?*}"
  url="${url%%#*}"

  if [[ -z "$url" ]]; then
    return 1
  fi

  # Handle full URL base (e.g. https://cdn.example.com/connect-four/)
  if [[ "$base_url" =~ ^https?:// ]]; then
    local norm_base="${base_url%/}/"
    if [[ "$url" == "${norm_base}"* ]]; then
      url="${url#"$norm_base"}"
    elif [[ "$url" =~ ^(https?:)?// ]] || [[ "$url" == data:* ]]; then
      # External asset not hosted under configured Vite base
      return 2
    else
      url="${url#./}"
      url="${url#/}"
    fi
  else
    # Skip external assets
    if [[ "$url" =~ ^(https?:)?// ]] || [[ "$url" == data:* ]]; then
      return 2
    fi

    if [[ "$base_url" == "./" || "$base_url" == "." || "$base_url" == "/" || -z "$base_url" ]]; then
      url="${url#./}"
      url="${url#/}"
    else
      local norm_base="/${base_url#/}"
      norm_base="${norm_base%/}/"
      if [[ "$url" == "${norm_base}"* ]]; then
        url="${url#"$norm_base"}"
      else
        url="${url#./}"
        url="${url#/}"
      fi
    fi
  fi

  # Reject traversal segments or empty path
  if [[ -z "$url" || "$url" == /* || "$url" == ".." || "$url" == "../"* || "$url" == *"/.." || "$url" == *"/../"* ]]; then
    return 1
  fi

  printf '%s' "$url"
  return 0
}

extract_html_attr() {
  local tag_line="$1"
  local attr_name="$2"
  local val=""

  if [[ "$tag_line" =~ [[:space:]]${attr_name}=\"([^\"]+)\" ]]; then
    val="${BASH_REMATCH[1]}"
  elif [[ "$tag_line" =~ [[:space:]]${attr_name}=\'([^\']+)\' ]]; then
    val="${BASH_REMATCH[1]}"
  fi

  printf '%s' "$val"
}

verify_dist_dir() {
  local dir="$1"
  local label="$2"

  if [[ -L "$dir" ]]; then
    log_err "${label} directory must not be a symlink: ${dir}"
    return 1
  fi

  if [[ ! -d "$dir" ]]; then
    log_err "${label} directory does not exist: ${dir}"
    return 1
  fi

  local canon_dir=""
  if ! canon_dir="$(resolve_path "$dir")"; then
    log_err "Unable to resolve canonical path for ${label}: ${dir}"
    return 1
  fi

  if ! check_no_escaping_symlinks "$dir" "$canon_dir"; then
    return 1
  fi

  local index_html="${dir}/index.html"
  if [[ -L "$index_html" || ! -f "$index_html" || ! -s "$index_html" ]]; then
    log_err "${label} index.html is missing, empty, or a symlink: ${index_html}"
    return 1
  fi

  if ! grep -Eiq 'id=("root"|'\''root'\'')' "$index_html"; then
    log_err "${label} index.html does not contain root mount element (id=\"root\")."
    return 1
  fi

  local js_count=0
  local css_count=0
  local tag_line=""
  local raw_ref=""
  local rel_path=""
  local asset_path=""
  local canon_asset=""
  local map_rc=0

  while IFS= read -r tag_line; do
    if [[ "$tag_line" =~ ^\<[sS][cC][rR][iI][pP][tT][[:space:]] ]]; then
      raw_ref="$(extract_html_attr "$tag_line" "src")"
      if [[ -n "$raw_ref" ]]; then
        map_rc=0
        rel_path="$(map_asset_url_to_relpath "$raw_ref")" || map_rc=$?
        if (( map_rc == 2 )); then
          continue
        elif (( map_rc != 0 )); then
          log_err "${label} index.html references unsafe or invalid JS asset path: ${raw_ref}"
          return 1
        fi
        asset_path="${dir}/${rel_path}"
        if [[ ! -f "$asset_path" || ! -s "$asset_path" ]]; then
          log_err "${label} referenced JS asset is missing or empty: ${rel_path} (from ${raw_ref})"
          return 1
        fi
        if ! canon_asset="$(resolve_path "$asset_path")" || [[ "$canon_asset" != "${canon_dir}/"* ]]; then
          log_err "${label} referenced JS asset resolves outside dist: ${raw_ref}"
          return 1
        fi
        js_count=$((js_count + 1))
      fi
    elif [[ "$tag_line" =~ ^\<[lL][iI][nN][kK][[:space:]] ]] && [[ "$tag_line" =~ [rR][eE][lL]=(\"stylesheet\"|\'stylesheet\') ]]; then
      raw_ref="$(extract_html_attr "$tag_line" "href")"
      if [[ -n "$raw_ref" ]]; then
        map_rc=0
        rel_path="$(map_asset_url_to_relpath "$raw_ref")" || map_rc=$?
        if (( map_rc == 2 )); then
          continue
        elif (( map_rc != 0 )); then
          log_err "${label} index.html references unsafe or invalid CSS asset path: ${raw_ref}"
          return 1
        fi
        asset_path="${dir}/${rel_path}"
        if [[ ! -f "$asset_path" || ! -s "$asset_path" ]]; then
          log_err "${label} referenced CSS asset is missing or empty: ${rel_path} (from ${raw_ref})"
          return 1
        fi
        if ! canon_asset="$(resolve_path "$asset_path")" || [[ "$canon_asset" != "${canon_dir}/"* ]]; then
          log_err "${label} referenced CSS asset resolves outside dist: ${raw_ref}"
          return 1
        fi
        css_count=$((css_count + 1))
      fi
    fi
  done < <(tr '\r\n' '  ' < "$index_html" | sed 's/</\n</g')

  if (( js_count < 1 )); then
    log_err "${label} index.html does not reference any local JavaScript asset."
    return 1
  fi

  if (( css_count < 1 )); then
    log_err "${label} index.html does not reference any local CSS stylesheet."
    return 1
  fi

  return 0
}

publish_dist() {
  local staged_dir="${RUN_TMP_DIR}/out"

  CURRENT_STAGE="pre-publish verification"
  log_step "Verifying staged build output before publishing"
  if ! verify_dist_dir "$staged_dir" "Staged build"; then
    fail "Staged build verification failed. Existing dist was not modified." 1
  fi
  log_ok "Staged build verified"

  CURRENT_STAGE="publishing dist"
  if [[ -L "$DIST_DIR" ]]; then
    fail "Refusing to publish: ${DIST_DIR} is a symlink." 1
  fi

  if [[ -e "$DIST_DIR" && ! -d "$DIST_DIR" ]]; then
    fail "Refusing to publish: ${DIST_DIR} exists and is not a directory." 1
  fi

  local had_previous=0
  if [[ -d "$DIST_DIR" ]]; then
    had_previous=1
    BACKUP_DIR="${PROJECT_ROOT}/.dist-backup.$$.$(date +%s)"
    log_step "Swapping new build into dist (preserving previous version for rollback)"
    local mv_rc=0
    mv "$DIST_DIR" "$BACKUP_DIR" || mv_rc=$?
    if (( mv_rc != 0 )); then
      BACKUP_DIR=""
      fail "Failed to back up existing dist before publishing." "$mv_rc"
    fi
  else
    log_step "Publishing initial build to dist"
  fi

  local publish_rc=0
  mv "$staged_dir" "$DIST_DIR" || publish_rc=$?
  if (( publish_rc == 0 )); then
    CURRENT_STAGE="post-publish verification"
    if ! verify_dist_dir "$DIST_DIR" "Published dist"; then
      publish_rc=1
    fi
  fi

  if (( publish_rc != 0 )); then
    CURRENT_STAGE="rollback"
    if (( had_previous )); then
      log_err "Publishing or post-publish verification failed; attempting rollback to previous dist."
      if [[ -e "$DIST_DIR" ]]; then
        mv "$DIST_DIR" "${RUN_TMP_DIR}/failed-dist" 2>/dev/null || rm -rf "$DIST_DIR" 2>/dev/null || true
      fi
      local rb_rc=0
      mv "$BACKUP_DIR" "$DIST_DIR" || rb_rc=$?
      if (( rb_rc != 0 )); then
        KEEP_BACKUP_ON_EXIT=1
        fail "Rollback failed! Previous dist backup has been preserved at: ${BACKUP_DIR}" "$rb_rc"
      fi
      BACKUP_DIR=""
      fail "Publish failed; previous dist was restored successfully." "$publish_rc"
    else
      if [[ -e "$DIST_DIR" ]]; then
        rm -rf "$DIST_DIR" 2>/dev/null || true
      fi
      fail "Initial publish or post-publish verification failed." "$publish_rc"
    fi
  fi

  if (( had_previous )) && [[ -n "$BACKUP_DIR" && -d "$BACKUP_DIR" ]]; then
    rm -rf "$BACKUP_DIR" || true
    BACKUP_DIR=""
  fi

  log_ok "Published and verified ${DIST_DIR}"
}

main() {
  SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)"
  PROJECT_ROOT="$SCRIPT_DIR"
  DIST_DIR="${PROJECT_ROOT}/dist"

  trap 'on_err $LINENO' ERR
  trap 'cleanup' EXIT
  trap 'on_signal INT 130' INT
  trap 'on_signal TERM 143' TERM
  trap 'on_signal HUP 129' HUP

  parse_args "$@"
  update_git_to_verified_commit
  check_docker
  prepare_build_context
  build_in_docker
  publish_dist

  CURRENT_STAGE="completed"
  log_ok "Update finished successfully (${TARGET_BRANCH} @ ${TARGET_COMMIT})"
}

{
  main "$@"
  exit $?
}
