package main

import (
	"errors"
	"math"
	"strconv"
	"strings"
	"time"
)

type GPU struct {
	Index     int     `json:"index"`
	Name      string  `json:"name"`
	UUID      string  `json:"uuid"`
	PCI       string  `json:"pci"`
	Total     int     `json:"total"`
	Free      int     `json:"free"`
	Used      int     `json:"used"`
	Util      int     `json:"util"`
	Temp      int     `json:"temp"`
	Watts     float64 `json:"watts"`
	Processes int     `json:"processes"`
	State     string  `json:"state"`
}

type Sample struct {
	At        int64      `json:"at"`
	CPU       float64    `json:"cpu"`
	Cores     int        `json:"cores"`
	Load      [3]float64 `json:"load"`
	MemTotal  float64    `json:"memTotal"` // KiB
	MemFree   float64    `json:"memFree"`
	DiskTotal float64    `json:"diskTotal"`
	DiskUsed  float64    `json:"diskUsed"`
	DiskFree  float64    `json:"diskFree"`
	Uptime    float64    `json:"uptime"`
	RX        float64    `json:"rx"` // bytes per second
	TX        float64    `json:"tx"`
	GPUs      []GPU      `json:"gpus"`
	Warning   string     `json:"warning"`
	Idle      int        `json:"idle"`
	cpuTicks  [2]float64
	netBytes  [2]float64
}

// Prefer the whole time between consecutive samples so bursts between two
// probes are included. The short probe remains the baseline after reconnects.
func (s *Sample) averageSince(prev *Sample, interval int) {
	if prev == nil {
		return
	}
	dt := s.Uptime - prev.Uptime
	if dt <= 0 || dt > float64(interval*2+15) {
		return
	}
	total, idle := s.cpuTicks[0]-prev.cpuTicks[0], s.cpuTicks[1]-prev.cpuTicks[1]
	if total > 0 && idle >= 0 && idle <= total {
		s.CPU = 100 * (1 - idle/total)
	}
	rx, tx := s.netBytes[0]-prev.netBytes[0], s.netBytes[1]-prev.netBytes[1]
	if prev.RX >= 0 && s.RX >= 0 && rx >= 0 && tx >= 0 {
		s.RX, s.TX = rx/dt, tx/dt
	}
}

func number(s string) float64 {
	x, err := strconv.ParseFloat(strings.TrimSpace(s), 64)
	if err != nil || math.IsNaN(x) || math.IsInf(x, 0) || x < 0 || x > 1e21 {
		return -1
	}
	return x
}

func integer(s string) int {
	n, err := strconv.Atoi(strings.TrimSpace(s))
	if err != nil || n < 0 {
		return -1
	}
	return n
}

func (g GPU) state() string {
	if g.Processes > 0 || g.Util > 5 {
		return "busy"
	}
	if g.Total <= 0 || g.Free < 0 || g.Free > g.Total || g.Util < 0 || g.Processes < 0 {
		return "unknown"
	}
	if float64(g.Free)/float64(g.Total) < 0.9 {
		return "busy"
	}
	return "idle"
}

func parseSample(lines []string) (*Sample, error) {
	s := &Sample{At: time.Now().UnixMilli(), GPUs: []GPU{}, RX: -1, TX: -1}
	var cpus, networks [][2]float64
	var times []float64
	section := ""
	gpuSeen, appsOK, badRows := false, false, false
	counts := map[string]int{}
	uuids := map[string]bool{}
	for _, line := range lines {
		switch line {
		case "gpu-begin":
			section = "gpu"
			gpuSeen = true
			continue
		case "apps-begin":
			section = "apps"
			continue
		case "apps-ok":
			appsOK = true
			continue
		case "gpu-end":
			section = ""
			continue
		case "":
			continue
		}
		if section != "" {
			row := strings.Split(line, ",")
			for i := range row {
				row[i] = strings.TrimSpace(row[i])
			}
			if section == "gpu" {
				if len(row) != 10 || integer(row[0]) < 0 || !strings.HasPrefix(row[2], "GPU-") || uuids[row[2]] {
					badRows = true
					continue
				}
				uuids[row[2]] = true
				s.GPUs = append(s.GPUs, GPU{Index: integer(row[0]), Name: row[1], UUID: row[2], PCI: row[3], Total: integer(row[4]), Free: integer(row[5]), Used: integer(row[6]), Util: integer(row[7]), Temp: integer(row[8]), Watts: number(row[9])})
			} else {
				if len(row) != 3 || !uuids[row[0]] || integer(row[1]) < 1 {
					badRows = true
					continue
				}
				counts[row[0]]++
			}
			continue
		}
		a := strings.Fields(line)
		if len(a) < 2 {
			continue
		}
		switch a[0] {
		case "cores":
			s.Cores = integer(a[1])
		case "up":
			times = append(times, number(a[1]))
		case "cpu", "net", "mem":
			if len(a) != 3 {
				continue
			}
			pair := [2]float64{number(a[1]), number(a[2])}
			if pair[0] < 0 || pair[1] < 0 {
				continue
			}
			switch a[0] {
			case "cpu":
				cpus = append(cpus, pair)
			case "net":
				networks = append(networks, pair)
			case "mem":
				s.MemTotal, s.MemFree = pair[0], pair[1]
			}
		case "disk", "load":
			if len(a) != 4 {
				continue
			}
			triplet := [3]float64{number(a[1]), number(a[2]), number(a[3])}
			if a[0] == "disk" {
				s.DiskTotal, s.DiskUsed, s.DiskFree = triplet[0], triplet[1], triplet[2]
			} else {
				s.Load = triplet
			}
		}
	}
	if len(cpus) != 2 || cpus[1][0] <= cpus[0][0] || len(times) != 2 || times[1] <= times[0] || s.MemTotal <= 0 || s.MemFree > s.MemTotal {
		return nil, errors.New("未能读取完整的 Linux /proc 指标，请检查系统与读取权限")
	}
	s.CPU = math.Min(100, math.Max(0, 100*(1-(cpus[1][1]-cpus[0][1])/(cpus[1][0]-cpus[0][0]))))
	s.Uptime = times[1]
	s.cpuTicks = cpus[1]
	if len(networks) == 2 && networks[1][0] >= networks[0][0] && networks[1][1] >= networks[0][1] {
		s.netBytes = networks[1]
		s.RX = (networks[1][0] - networks[0][0]) / (times[1] - times[0])
		s.TX = (networks[1][1] - networks[0][1]) / (times[1] - times[0])
	}
	if gpuSeen && (len(s.GPUs) == 0 || badRows || !appsOK) {
		s.Warning = "NVIDIA 指标或进程列表不完整，已暂停空闲提醒"
	}
	for i := range s.GPUs {
		g := &s.GPUs[i]
		g.Processes = counts[g.UUID]
		if !appsOK || badRows {
			g.Processes = -1
		}
		g.State = g.state()
		if g.State == "idle" {
			s.Idle++
		}
	}
	return s, nil
}
