export LC_ALL=C
printf '@portern-files\000'
if find . -maxdepth 0 -printf '' 2>/dev/null; then
    find . -mindepth 1 -maxdepth 1 -printf '%y\0%s\0%T@\0%f\0'
else
    # BusyBox find may lack -printf.
    for p in ./* ./.[!.]* ./..?*; do
        if [ -L "$p" ]; then kind=l
        elif [ -d "$p" ]; then kind=d
        elif [ -e "$p" ]; then kind=f
        else continue
        fi
        meta=$(stat -c '%s %Y' "$p") || exit 73
        printf '%s\000%s\000%s\000%s\000' "$kind" "${meta% *}" "${meta#* }" "${p#./}"
    done
fi
