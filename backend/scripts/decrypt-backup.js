const fs = require('fs');
const crypto = require('crypto');
const { Transform } = require('stream');
const { pipeline } = require('stream/promises');
const { createReadStream, createWriteStream } = require('fs');

function getKey() {
  const value = process.env.BACKUP_ENCRYPTION_KEY;
  if (!value) throw new Error('BACKUP_ENCRYPTION_KEY est requis.');
  const key = Buffer.from(value, 'base64');
  if (key.length !== 32) throw new Error('BACKUP_ENCRYPTION_KEY doit décoder en 32 octets.');
  return key;
}

class DecryptedBackupStream extends Transform {
  constructor(key) {
    super();
    this.key = key;
    this.header = Buffer.alloc(0);
    this.tail = Buffer.alloc(0);
    this.decipher = null;
  }

  _transform(chunk, encoding, callback) {
    try {
      let data = Buffer.concat([this.header, chunk]);
      if (!this.decipher) {
        if (data.length < 16) {
          this.header = data;
          return callback();
        }
        if (data.subarray(0, 4).toString() !== 'RPB1') throw new Error('Format de sauvegarde inconnu.');
        this.decipher = crypto.createDecipheriv('aes-256-gcm', this.key, data.subarray(4, 16));
        data = data.subarray(16);
        this.header = Buffer.alloc(0);
      }

      const combined = Buffer.concat([this.tail, data]);
      const encryptedLength = Math.max(0, combined.length - 16);
      if (encryptedLength) this.push(this.decipher.update(combined.subarray(0, encryptedLength)));
      this.tail = combined.subarray(encryptedLength);
      callback();
    } catch (error) {
      callback(error);
    }
  }

  _flush(callback) {
    try {
      if (!this.decipher || this.tail.length !== 16) throw new Error('Sauvegarde tronquée ou invalide.');
      this.decipher.setAuthTag(this.tail);
      this.push(this.decipher.final());
      callback();
    } catch (error) {
      callback(new Error(`Déchiffrement/contrôle d’intégrité échoué : ${error.message}`));
    }
  }
}

async function main() {
  const [input, output] = process.argv.slice(2);
  if (!input || !output) throw new Error('Usage: node scripts/decrypt-backup.js archive.dump.rpb archive.dump');
  if (fs.existsSync(output)) throw new Error('Le fichier de sortie existe déjà; choisissez un nouveau nom.');
  try {
    await pipeline(createReadStream(input), new DecryptedBackupStream(getKey()), createWriteStream(output, { flags: 'wx', mode: 0o600 }));
    console.log(`Archive déchiffrée et authentifiée : ${output}`);
  } catch (error) {
    fs.rmSync(output, { force: true });
    throw error;
  }
}

main().catch((error) => {
  console.error(`Restauration impossible : ${error.message}`);
  process.exitCode = 1;
});
