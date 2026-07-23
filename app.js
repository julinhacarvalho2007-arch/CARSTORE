/**
 * CARSTORE AUTO VENDAS - Lógica de Negócios e Manipulação do DOM
 */

import { 
  db, 
  collection, 
  addDoc, 
  deleteDoc, 
  doc, 
  onSnapshot, 
  query, 
  orderBy, 
  serverTimestamp 
} from './firebase.js';

// --- Seletores de Elementos do DOM ---
const vehicleForm = document.getElementById('vehicle-form');
const btnSubmit = document.getElementById('btn-submit');
const btnText = btnSubmit.querySelector('.btn-text');
const btnLoader = btnSubmit.querySelector('.btn-loader');

const carsGrid = document.getElementById('cars-grid');
const emptyState = document.getElementById('empty-state');
const searchInput = document.getElementById('search-input');
const sortSelect = document.getElementById('sort-select');

const statTotal = document.getElementById('stat-total');
const statAvgPrice = document.getElementById('stat-avg-price');
const statNewest = document.getElementById('stat-newest');

const modal = document.getElementById('vehicle-modal');
const modalBody = document.getElementById('modal-body');
const modalClose = document.getElementById('modal-close');
const btnBackToTop = document.getElementById('btn-back-to-top');

// Estado Local da Aplicação
let vehiclesState = [];
let unsubscribeListener = null;

// --- Função Utilitária de Formatação de Moeda ---
const formatCurrency = (value) => {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
};

// --- Sistema de Notificações Toast ---
const showToast = (message, type = 'success') => {
  const toastContainer = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  const icon = type === 'success' ? 'fa-circle-check' : 'fa-circle-exclamation';
  toast.innerHTML = `<i class="fa-solid ${icon}"></i> <span>${message}</span>`;
  
  toastContainer.appendChild(toast);
  
  setTimeout(() => {
    toast.style.animation = 'slideIn 0.3s ease-out reverse forwards';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
};

// --- Renderização de Skeletons (Carregamento) ---
const renderSkeletons = () => {
  carsGrid.innerHTML = Array(3).fill('').map(() => `
    <div class="skeleton skeleton-card"></div>
  `).join('');
};

// --- Renderização dos Cards de Veículos ---
const renderVehicles = (vehicles) => {
  if (vehicles.length === 0) {
    carsGrid.innerHTML = '';
    emptyState.classList.remove('hidden');
    return;
  }

  emptyState.classList.add('hidden');
  carsGrid.innerHTML = vehicles.map(car => `
    <article class="car-card">
      <div class="car-thumb">
        <img src="${car.imagem}" alt="${car.marca} ${car.modelo}" 
             onerror="this.onerror=null; this.src='https://via.placeholder.com/250x160?text=Sem+Foto';">
        <span class="car-year-badge">${car.ano}</span>
      </div>
      <div class="car-body">
        <span class="car-brand">${car.marca}</span>
        <h3 class="car-model">${car.modelo}</h3>
        <div class="car-price">${formatCurrency(car.preco)}</div>
        <div class="car-actions">
          <button class="btn btn-outline btn-sm btn-details" data-id="${car.id}" style="color: var(--bg-dark); border-color: var(--border-color);">
            <i class="fa-solid fa-eye"></i> Detalhes
          </button>
          <button class="btn btn-danger btn-sm btn-delete" data-id="${car.id}">
            <i class="fa-solid fa-trash"></i> Excluir
          </button>
        </div>
      </div>
    </article>
  `).join('');

  // Atribui ouvintes de eventos para os botões dos cards
  document.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', (e) => handleDeleteVehicle(e.currentTarget.dataset.id));
  });

  document.querySelectorAll('.btn-details').forEach(btn => {
    btn.addEventListener('click', (e) => handleOpenModal(e.currentTarget.dataset.id));
  });
};

// --- Atualização de Estatísticas Dinâmicas ---
const updateDashboardStats = (vehicles) => {
  const total = vehicles.length;
  statTotal.textContent = total;

  if (total === 0) {
    statAvgPrice.textContent = 'R$ 0,00';
    statNewest.textContent = 'Nenhum';
    return;
  }

  const avgPrice = vehicles.reduce((acc, car) => acc + Number(car.preco), 0) / total;
  statAvgPrice.textContent = formatCurrency(avgPrice);

  const newestCar = vehicles[0]; // Primeiro do snapshot ordenado
  statNewest.textContent = `${newestCar.marca} ${newestCar.modelo}`;
};

// --- Leitura em Tempo Real do Firestore (onSnapshot) ---
const initFirestoreRealtimeListener = (sortCriteria = 'recentes') => {
  renderSkeletons();

  if (unsubscribeListener) {
    unsubscribeListener(); // Cancela o listener anterior se existir
  }

  const carsRef = collection(db, 'carros');
  let q;

  // Define a consulta com base na opção selecionada
  switch (sortCriteria) {
    case 'antigos':
      q = query(carsRef, orderBy('criadoEm', 'asc'));
      break;
    case 'preco-asc':
      q = query(carsRef, orderBy('preco', 'asc'));
      break;
    case 'preco-desc':
      q = query(carsRef, orderBy('preco', 'desc'));
      break;
    case 'ano-desc':
      q = query(carsRef, orderBy('ano', 'desc'));
      break;
    case 'ano-asc':
      q = query(carsRef, orderBy('ano', 'asc'));
      break;
    case 'recentes':
    default:
      q = query(carsRef, orderBy('criadoEm', 'desc'));
      break;
  }

  unsubscribeListener = onSnapshot(q, (snapshot) => {
    vehiclesState = snapshot.docs.map(docSnapshot => ({
      id: docSnapshot.id,
      ...docSnapshot.data()
    }));

    updateDashboardStats(vehiclesState);
    applySearchFilter();
  }, (error) => {
    console.error("Erro no Firestore: ", error);
    showToast('Falha ao sincronizar dados com o servidor.', 'error');
  });
};

// --- Filtro Local por Pesquisa de Texto ---
const applySearchFilter = () => {
  const queryText = searchInput.value.toLowerCase().trim();
  
  const filteredVehicles = vehiclesState.filter(car => {
    const brandMatch = car.marca.toLowerCase().includes(queryText);
    const modelMatch = car.modelo.toLowerCase().includes(queryText);
    return brandMatch || modelMatch;
  });

  renderVehicles(filteredVehicles);
};

// --- Validação e Cadastro do Veículo ---
vehicleForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const marca = document.getElementById('marca').value.trim();
  const modelo = document.getElementById('modelo').value.trim();
  const ano = parseInt(document.getElementById('ano').value);
  const preco = parseFloat(document.getElementById('preco').value);
  const imagem = document.getElementById('imagem').value.trim();

  // Validações
  if (!marca || !modelo || isNaN(ano) || isNaN(preco) || !imagem) {
    showToast('Por favor, preencha todos os campos corretamente.', 'error');
    return;
  }

  if (ano < 1900 || ano > new Date().getFullYear() + 1) {
    showToast('Por favor, informe um ano válido.', 'error');
    return;
  }

  if (preco <= 0) {
    showToast('O preço do veículo deve ser maior que zero.', 'error');
    return;
  }

  // Estado de Carregamento
  btnSubmit.disabled = true;
  btnText.classList.add('hidden');
  btnLoader.classList.remove('hidden');

  try {
    await addDoc(collection(db, 'carros'), {
      marca,
      modelo,
      ano,
      preco,
      imagem,
      criadoEm: serverTimestamp()
    });

    showToast('Veículo cadastrado com sucesso!', 'success');
    vehicleForm.reset();
  } catch (error) {
    console.error("Erro ao salvar: ", error);
    showToast('Erro ao cadastrar veículo no banco de dados.', 'error');
  } finally {
    btnSubmit.disabled = false;
    btnText.classList.remove('hidden');
    btnLoader.classList.add('hidden');
  }
});

// --- Exclusão de Veículo ---
const handleDeleteVehicle = async (id) => {
  if (confirm('Tem certeza de que deseja remover este veículo do estoque?')) {
    try {
      await deleteDoc(doc(db, 'carros', id));
      showToast('Veículo excluído com sucesso.', 'success');
    } catch (error) {
      console.error("Erro ao excluir: ", error);
      showToast('Falha ao excluir o veículo.', 'error');
    }
  }
};

// --- Modal de Detalhes do Veículo ---
const handleOpenModal = (id) => {
  const car = vehiclesState.find(item => item.id === id);
  if (!car) return;

  modalBody.innerHTML = `
    <img src="${car.imagem}" alt="${car.marca} ${car.modelo}" onerror="this.src='https://via.placeholder.com/250x160?text=Sem+Foto';">
    <div class="modal-info">
      <span class="car-brand">${car.marca}</span>
      <h2>${car.modelo}</h2>
      <h3 class="car-price" style="margin-top: 10px;">${formatCurrency(car.preco)}</h3>
      <hr style="margin: 20px 0; border: none; border-top: 1px solid var(--border-color);">
      <p><strong><i class="fa-regular fa-calendar"></i> Ano de Fabricação:</strong> ${car.ano}</p>
      <p><strong><i class="fa-solid fa-shield-halved"></i> Garantia:</strong> Checkup completo de 90 dias incluso</p>
      <button class="btn btn-primary btn-block" style="margin-top: 24px;" onclick="alert('Iniciando atendimento via WhatsApp...')">
        <i class="fa-brands fa-whatsapp"></i> Tenho Interesse
      </button>
    </div>
  `;

  modal.classList.remove('hidden');
};

modalClose.addEventListener('click', () => modal.classList.add('hidden'));
modal.addEventListener('click', (e) => {
  if (e.target === modal) modal.classList.add('hidden');
});

// --- Eventos de Ordenação e Pesquisa ---
sortSelect.addEventListener('change', (e) => initFirestoreRealtimeListener(e.target.value));
searchInput.addEventListener('input', applySearchFilter);

// --- Botão Voltar ao Topo & Efeitos de Scroll ---
window.addEventListener('scroll', () => {
  if (window.scrollY > 300) {
    btnBackToTop.classList.remove('hidden');
  } else {
    btnBackToTop.classList.add('hidden');
  }
});

btnBackToTop.addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

// --- Inicialização ---
document.addEventListener('DOMContentLoaded', () => {
  initFirestoreRealtimeListener();
});