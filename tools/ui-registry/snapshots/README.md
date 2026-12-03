# Historical snapshots

`3.0.2.json.gz` preserves the registry extracted from the authoritative, unmodified source at
`26434fa03bddc79404cc38d2b510635ac7172a3b`. It was generated with that revision's catalog and
registry contracts in an isolated source directory, using the repository's installed toolchain.

`3.1.0.json.gz` preserves the extracted registry at
`ccac05f` before the 3.2.0 changes. Every recorded source hash was checked against that clean
revision before archiving. Its complete admin templates are under `templates/versions/3.1.0`;
the 3.0.2 users recipe overrides that historical baseline.

The compressed JSON contains `{ digest, snapshot }`. `digest` is the SHA-256 of
`JSON.stringify(snapshot)`; readers verify both it and the requested version before returning data.
Use `gzip -dc tools/ui-registry/snapshots/3.0.2.json.gz` to inspect the complete record.

Keep historical snapshots immutable. Extract new APIs under a new library version. The build
copies these records to packaged `content/snapshots`; version-specific changed recipe files live
under `tools/mcp-server/templates/versions`.
