use nppes::prelude::*;
use serde_json::json;
use std::io::{Write, BufWriter};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let args: Vec<String> = std::env::args().collect();
    let reader = NppesReader::new().with_progress_bar(false);
    // Python streams the multi-million-row archive first; this library only loads PMHNP rows.
    // Fail on schema/parser errors; never silently call a partial parse complete.
    let rows = reader.load_main_data(&args[1])?;
    let mut out = BufWriter::new(std::fs::File::create(&args[2])?);
    for p in rows {
        if !p.taxonomy_codes.iter().any(|t| t.code == "363LP0808X") { continue; }
        let kind = match p.entity_type.as_ref().map(|t| t.to_code()) { Some("1") => "NPI-1", Some("2") => "NPI-2", _ => continue };
        let a = &p.practice_address;
        let record = json!({
            "number": p.npi.as_str(), "enumeration_type": kind,
            "basic": {"first_name":p.provider_name.first,"middle_name":p.provider_name.middle,"last_name":p.provider_name.last,
                "organization_name":p.display_name(),"credential":p.provider_name.credential,"status":"A",
                "enumeration_date":p.enumeration_date,"last_updated":p.last_update_date},
            "addresses":[{"address_purpose":"LOCATION","address_1":a.line_1,"address_2":a.line_2,
                "city":a.city,"state":a.state.as_ref().map(|s|s.as_code()),"postal_code":a.postal_code,"telephone_number":a.telephone}],
            "taxonomies":[{"code":"363LP0808X"}]
        });
        writeln!(out,"{}",record)?;
    }
    out.flush()?;
    Ok(())
}
