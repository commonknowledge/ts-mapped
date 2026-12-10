// Parameters of the legacy `hashPassword`: Node's scrypt defaults, 64 byte key
const SCRYPT_COST = 16384;
const SCRYPT_BLOCK_SIZE = 8;
const SCRYPT_PARALLELIZATION = 1;
const SCRYPT_KEY_LENGTH = 64;

const toUnpaddedBase64 = (bytes: Buffer) =>
  bytes.toString("base64").replace(/=+$/, "");

/**
 * Converts a legacy `salt:hash` password hash into the scrypt PHC string
 * that WorkOS imports, e.g. `$scrypt$v=1$n=16384,r=8,p=1,kl=64$<salt>$<hash>`.
 *
 * The legacy hash passed its salt to scrypt as a hex *string*, so the salt
 * bytes scrypt used are that string's characters, not the decoded hex. The
 * key, on the other hand, was hex encoded after hashing. WorkOS wants both
 * as raw bytes in unpadded base64.
 */
export function toWorkOSPasswordHash(passwordHash: string): string | null {
  const [salt, hexKey] = passwordHash.split(":");
  if (!salt || !hexKey || !/^[0-9a-f]+$/i.test(hexKey)) {
    return null;
  }
  const key = Buffer.from(hexKey, "hex");
  if (key.length !== SCRYPT_KEY_LENGTH) {
    return null;
  }
  const params = `n=${SCRYPT_COST},r=${SCRYPT_BLOCK_SIZE},p=${SCRYPT_PARALLELIZATION},kl=${SCRYPT_KEY_LENGTH}`;
  const encodedSalt = toUnpaddedBase64(Buffer.from(salt, "utf8"));
  return `$scrypt$v=1$${params}$${encodedSalt}$${toUnpaddedBase64(key)}`;
}
