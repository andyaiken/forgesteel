#!/bin/bash -e

APP_PREFIX="FORGESTEEL_"
ASSET_DIR=/usr/share/nginx/html

# # Check if APP_PREFIX is set
# : "${APP_PREFIX:?APP_PREFIX must be set (e.g. APP_PREFIX='APP_PREFIX_')}"

# # Check if ASSET_DIRS is set
# : "${ASSET_DIR:?Must set ASSET_DIR to one path}"

# Check if the directory exists
if [ ! -d "$ASSET_DIR" ]; then
    # If not, display a warning message and skip to the next iteration
    echo "Warning: directory '$ASSET_DIR' not found, skipping."
    continue
fi

# Display the current directory being scanned
echo "Scanning directory: $ASSET_DIR"

# Iterate through each environment variable that starts with APP_PREFIX
env | grep "^${APP_PREFIX}" | while IFS= read -r line; do
    # Split at the first '=' only: the value can contain '=' too (a password often ends with one),
    # which `IFS='=' read key value` would drop from the end
    key="${line%%=*}"
    value="${line#*=}"

    # Display the variable being replaced (not its value, which can be a password)
    echo "  • Replacing ${key}"

    # Characters sed would treat specially in the replacement: backslash, '&' (the matched text) and '|' (the delimiter)
    escaped=$(printf '%s' "$value" | sed -e 's/[\\&|]/\\&/g')

    # Use find and sed to replace the variable in all files within the directory
    find "$ASSET_DIR" -type f \
        -exec sed -i "s|${key}|${escaped}|g" {} +
done
