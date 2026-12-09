import 'server-only'
import { env } from '@/lib/env'

export const pepper = () => Buffer.from(env().TOKEN_PEPPER, 'base64')
export const encryptionKey = () => Buffer.from(env().TOKEN_ENCRYPTION_KEY, 'base64')
