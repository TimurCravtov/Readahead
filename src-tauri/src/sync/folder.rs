//! Sync through a plain folder: the document is a file in it. Point the folder at
//! Dropbox, OneDrive, Syncthing, a network share... and whatever keeps that
//! folder in step carries the data between devices.

use super::{Provider, FILE_NAME};
use crate::library::err;
use async_trait::async_trait;
use std::{fs, io::ErrorKind, path::PathBuf};

pub struct Folder {
    dir: PathBuf,
}

impl Folder {
    pub fn new(dir: PathBuf) -> Self {
        Self { dir }
    }
}

#[async_trait]
impl Provider for Folder {
    async fn read(&self) -> Result<Option<Vec<u8>>, String> {
        match fs::read(self.dir.join(FILE_NAME)) {
            Ok(bytes) => Ok(Some(bytes)),
            Err(e) if e.kind() == ErrorKind::NotFound => Ok(None),
            Err(e) => Err(format!("Could not read the sync folder: {e}")),
        }
    }

    async fn write(&self, data: Vec<u8>) -> Result<(), String> {
        // Write beside the file and rename, so another device never sees half a document.
        let tmp = self.dir.join(format!("{FILE_NAME}.tmp"));
        fs::write(&tmp, data).map_err(|e| format!("Could not write to the sync folder: {e}"))?;
        fs::rename(&tmp, self.dir.join(FILE_NAME)).map_err(err)
    }
}
