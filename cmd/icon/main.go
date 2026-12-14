// Command icon embeds the original multi-resolution artwork, manifest and
// version metadata in the Windows executable. Run from the repository root.
package main

import (
	"bytes"
	"encoding/json"
	"flag"
	"fmt"
	"log"
	"os"
	"regexp"

	"github.com/tc-hib/winres"
	"github.com/tc-hib/winres/version"
)

func resources() error {
	raw, err := os.ReadFile("frontend/package.json")
	if err != nil {
		return err
	}
	var pkg struct {
		Version string `json:"version"`
	}
	if err = json.Unmarshal(raw, &pkg); err != nil {
		return err
	}
	if !regexp.MustCompile(`^[0-9]{1,4}\.[0-9]{1,4}\.[0-9]{1,4}$`).MatchString(pkg.Version) {
		return fmt.Errorf("expected a numeric release version, got %q", pkg.Version)
	}

	file, err := os.Open("assets/Portern.ico")
	if err != nil {
		return err
	}
	defer file.Close()
	icon, err := winres.LoadICO(file)
	if err != nil {
		return err
	}

	var rs winres.ResourceSet
	if err = rs.SetIcon(winres.ID(3), icon); err != nil {
		return err
	}

	var info version.Info
	for _, p := range [][2]string{
		{version.ProductName, "Portern"},
		{version.FileDescription, "Portern — SSH server monitor"},
		{version.InternalName, "Portern"},
		{version.OriginalFilename, "Portern.exe"},
		{version.LegalCopyright, "Copyright 2026 Portern contributors"},
	} {
		if err = info.Set(version.LangDefault, p[0], p[1]); err != nil {
			return err
		}
	}
	info.SetProductVersion(pkg.Version)
	info.SetFileVersion(pkg.Version + ".0")
	rs.SetVersionInfo(info)
	rs.SetManifest(winres.AppManifest{DPIAwareness: winres.DPIPerMonitorV2, UseCommonControlsV6: true, LongPathAware: true})
	out, err := os.Create("portern_windows_amd64.syso")
	if err != nil {
		return err
	}
	if err = rs.WriteObject(out, winres.ArchAMD64); err != nil {
		out.Close()
		return err
	}
	return out.Close()
}

func verify(path string) error {
	f, err := os.Open(path)
	if err != nil {
		return err
	}
	defer f.Close()
	rs, err := winres.LoadFromEXE(f)
	if err != nil {
		return err
	}
	actual, err := rs.GetIcon(winres.ID(3))
	if err != nil {
		return err
	}
	src, err := os.Open("assets/Portern.ico")
	if err != nil {
		return err
	}
	defer src.Close()
	expected, err := winres.LoadICO(src)
	if err != nil {
		return err
	}
	var got, want bytes.Buffer
	if err = actual.SaveICO(&got); err != nil {
		return err
	}
	if err = expected.SaveICO(&want); err != nil {
		return err
	}
	if !bytes.Equal(got.Bytes(), want.Bytes()) {
		return fmt.Errorf("executable icon differs from assets/Portern.ico")
	}
	fmt.Println("Verified Windows icon resource")
	return nil
}

func main() {
	exe := flag.String("verify", "", "check all icon frames embedded in an executable")
	flag.Parse()
	if *exe != "" {
		if err := verify(*exe); err != nil {
			log.Fatal(err)
		}
		return
	}
	if err := resources(); err != nil {
		log.Fatal(err)
	}
}
