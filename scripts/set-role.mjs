// Usage: node --env-file=.env.local scripts/set-role.mjs <email> <role>
import { cert, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

const ROLES = ["superAdmin", "admin", "moderator", "editor", "galleryManager", "student"];
const [email, role] = process.argv.slice(2);
if (!email || !ROLES.includes(role)) {
  console.error(`Usage: node --env-file=.env.local scripts/set-role.mjs <email> <role>\nRoles: ${ROLES.join(", ")}`);
  process.exit(1);
}

initializeApp({
  credential: cert({
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
  }),
});

const user = await getAuth().getUserByEmail(email);
await getAuth().setCustomUserClaims(user.uid, { role });
await getFirestore().doc(`users/${user.uid}`).set({ role, status: "verified" }, { merge: true });
console.log(`${email} is now ${role}. Sign out and back in to refresh the token.`);
