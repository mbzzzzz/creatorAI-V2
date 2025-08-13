
import firebase from 'firebase/compat/app';
import 'firebase/compat/auth';
import 'firebase/compat/firestore';

// IMPORTANT: Replace this with your app's Firebase project configuration.
// You can get this from the Firebase console (Project Settings > General).
// This app will not function correctly until you do this.
const firebaseConfig = {
  apiKey: "AIzaSyD0ScNvpaCOUYR9pYxfIzrNKDbsW0eL434", // Replace with your key
  authDomain: "creatorai-b62c3.firebaseapp.com", // Replace with your domain
  projectId: "creatorai-b62c3", // Replace with your project ID
  storageBucket: "creatorai-b62c3.firebasestorage.app", // Replace with your bucket
  messagingSenderId: "83614823865", // Replace with your sender ID
  appId: "1:83614823865:web:2f54b91b33ad33f160f268" // Replace with your App ID
};

// Initialize Firebase
const app = !firebase.apps.length ? firebase.initializeApp(firebaseConfig) : firebase.app();
const auth = firebase.auth();
const db = firebase.firestore();

// Enable Firestore offline persistence with tab synchronization.
// This allows the app to work offline and load faster on subsequent visits.
db.enablePersistence({ synchronizeTabs: true })
  .catch((err) => {
    if (err.code == 'failed-precondition') {
      // This is a normal scenario when multiple tabs are open.
      console.warn("Firestore persistence failed because multiple tabs are open. App will still work online.");
    } else if (err.code == 'unimplemented') {
      // The current browser does not support all of the features required for persistence.
      console.warn("Firestore persistence is not supported in this browser. App will only work online.");
    }
  });


export { app, auth, db };