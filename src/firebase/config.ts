import type { FirebaseOptions } from 'firebase/app'

const env = import.meta.env

/**
 * Public Firebase Web App configuration.
 *
 * Vite embeds every VITE_* value in the browser bundle. `.env.local` keeps the
 * values out of Git, not out of the browser. These values identify the project
 * and are not secrets; access control belongs in Firebase Authentication and
 * Firestore/Storage Security Rules. Never put service-account credentials,
 * private keys or admin SDK secrets in a VITE_* variable.
 */
/**
 * This application may only use the DELIVERY project. A NOMAD configuration is
 * rejected outright; any other project is treated as unconfigured so the app
 * falls back to the local demo instead of writing to an unintended database.
 */
export const DELIVERY_PROJECT_ID = 'delivery-231a0'
export const NOMAD_PROJECT_ID = 'nomad-815ab'

const configuredProjectId = String(env.VITE_FIREBASE_PROJECT_ID ?? '').trim()

export const firebaseProjectError =
  configuredProjectId === NOMAD_PROJECT_ID
    ? 'NOMAD is not a permitted database for this app. Configure the DELIVERY project (delivery-231a0).'
    : configuredProjectId && configuredProjectId !== DELIVERY_PROJECT_ID
      ? `This app may only connect to the DELIVERY project (${DELIVERY_PROJECT_ID}).`
      : ''

export const isFirebaseConfigured = Boolean(
  env.VITE_FIREBASE_API_KEY &&
    env.VITE_FIREBASE_AUTH_DOMAIN &&
    env.VITE_FIREBASE_PROJECT_ID &&
    env.VITE_FIREBASE_STORAGE_BUCKET &&
    env.VITE_FIREBASE_MESSAGING_SENDER_ID &&
    env.VITE_FIREBASE_APP_ID &&
    !firebaseProjectError,
)

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
} satisfies FirebaseOptions
