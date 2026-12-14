# Run inside the selected directory. Only the caller supplies the tick.
export LC_ALL=C

counters() {
    awk '/^cpu / {printf "cpu %.0f %.0f\n", $2+$3+$4+$5+$6+$7+$8+$9,$5+$6; exit}' /proc/stat
    awk -F'[: ]+' '/:/ && $0 !~ /^[ \t]*lo:/ {
        n=($1=="")?2:1; rx+=$(n+1); tx+=$(n+9)
    } END {printf "net %.0f %.0f\n",rx,tx}' /proc/net/dev
    awk '{print "up",$1}' /proc/uptime
}

sample() {
    printf '\n@portern-v1\n' || return 1
    counters
    awk '/^processor[ \t]*:/ {n++} END {print "cores",n+0}' /proc/cpuinfo
    awk '/^MemTotal:/ {t=$2} /^MemAvailable:/ {a=$2}
         END {print "mem",t,a}' /proc/meminfo
    awk '{print "load",$1,$2,$3}' /proc/loadavg
    df -Pk . | awk 'NR==2 {print "disk",$2,$3,$4}'
    if command -v nvidia-smi >/dev/null 2>&1; then
        printf 'gpu-begin\n'
        if nvidia-smi --query-gpu=index,name,uuid,pci.bus_id,memory.total,memory.free,memory.used,utilization.gpu,temperature.gpu,power.draw --format=csv,noheader,nounits 2>/dev/null; then
            printf 'apps-begin\n'
            if nvidia-smi --query-compute-apps=gpu_uuid,pid,used_gpu_memory --format=csv,noheader,nounits 2>/dev/null; then
                printf 'apps-ok\n'
            fi
        fi
        printf 'gpu-end\n'
    fi
    sleep 0.4
    counters
    printf '@end\n'
}
