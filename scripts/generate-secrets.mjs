// Gera segredos para o .env (TOKEN_PEPPER e TOKEN_ENCRYPTION_KEY).
import { randomBytes } from 'node:crypto'
console.log(`TOKEN_PEPPER=${randomBytes(32).toString('base64')}`)
console.log(`TOKEN_ENCRYPTION_KEY=${randomBytes(32).toString('base64')}`)
