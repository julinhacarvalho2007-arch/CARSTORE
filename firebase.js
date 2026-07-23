/**
 * CARSTORE AUTO VENDAS - Configuração do Firebase v10 (ES Modules)
 */

// Importa as funções necessárias dos SDKs do Firebase v10
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { 
  getFirestore, 
  collection, 
  addDoc, 
  deleteDoc, 
  doc, 
  onSnapshot, 
  query, 
  orderBy, 
  serverTimestamp 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// Suas credenciais do Firebase Web App
const firebaseConfig = {
  apiKey: "SUA_API_KEY_AQUI",
  authDomain: "seu-projeto.firebaseapp.com",
  projectId: "seu-projeto-id",
  storageBucket: "seu-projeto.appspot.com",
  messagingSenderId: "123456789000",
  appId: "1:123456789000:web:abcdef123456"
};

// Inicializa a aplicação Firebase
const app = initializeApp(firebaseConfig);

// Inicializa a instância do Firestore Cloud Database
const db = getFirestore(app);

// Exporta as instâncias e funções do Firestore para uso nos módulos
export { 
  db, 
  collection, 
  addDoc, 
  deleteDoc, 
  doc, 
  onSnapshot, 
  query, 
  orderBy, 
  serverTimestamp 
};