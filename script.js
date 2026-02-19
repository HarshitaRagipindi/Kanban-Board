// State
let tasks = JSON.parse(localStorage.getItem('kanbanTasks')) || [];
let draggedTask = null;

// DOM Elements
const taskModal = document.getElementById('taskModal');
const taskForm = document.getElementById('taskForm');
const searchInput = document.getElementById('searchInput');
const filterPriority = document.getElementById('filterPriority');
const themeToggle = document.getElementById('themeToggle');
const exportBtn = document.getElementById('exportBtn');
const importBtn = document.getElementById('importBtn');
const importFile = document.getElementById('importFile');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    loadTheme();
    renderBoard();
    setupEventListeners();
});

// Event Listeners
function setupEventListeners() {
    taskForm.addEventListener('submit', handleTaskSubmit);
    searchInput.addEventListener('input', renderBoard);
    filterPriority.addEventListener('change', renderBoard);
    themeToggle.addEventListener('click', toggleTheme);
    exportBtn.addEventListener('click', exportBoard);
    importBtn.addEventListener('click', () => importFile.click());
    importFile.addEventListener('change', importBoard);
    
    // Setup drag and drop for columns
    document.querySelectorAll('.tasks').forEach(column => {
        column.addEventListener('dragover', handleDragOver);
        column.addEventListener('drop', handleDrop);
        column.addEventListener('dragleave', handleDragLeave);
    });
}

// Render Board
function renderBoard() {
    const searchTerm = searchInput.value.toLowerCase();
    const priorityFilter = filterPriority.value;
    
    // Filter tasks
    let filteredTasks = tasks.filter(task => {
        const matchesSearch = task.title.toLowerCase().includes(searchTerm) || 
                            (task.description && task.description.toLowerCase().includes(searchTerm));
        const matchesPriority = !priorityFilter || task.priority === priorityFilter;
        return matchesSearch && matchesPriority;
    });
    
    // Render each column
    ['todo', 'progress', 'done'].forEach(status => {
        const columnTasks = filteredTasks.filter(task => task.status === status);
        const tasksContainer = document.getElementById(`tasks-${status}`);
        const countElement = document.getElementById(`count-${status}`);
        
        tasksContainer.innerHTML = columnTasks.map(task => createTaskCard(task)).join('');
        countElement.textContent = columnTasks.length;
        
        // Add drag listeners to task cards
        tasksContainer.querySelectorAll('.task-card').forEach(card => {
            card.addEventListener('dragstart', handleDragStart);
            card.addEventListener('dragend', handleDragEnd);
        });
    });
}

// Create Task Card HTML
function createTaskCard(task) {
    const isOverdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== 'done';
    
    return `
        <div class="task-card" draggable="true" data-id="${task.id}">
            <div class="task-header">
                <div class="task-title">${task.title}</div>
                <div class="task-actions">
                    <button class="task-btn" onclick="editTask('${task.id}')" title="Edit">✏️</button>
                    <button class="task-btn" onclick="deleteTask('${task.id}')" title="Delete">🗑️</button>
                </div>
            </div>
            ${task.description ? `<div class="task-description">${task.description}</div>` : ''}
            <div class="task-meta">
                <span class="priority-badge priority-${task.priority}">${task.priority.toUpperCase()}</span>
                ${task.dueDate ? `<span class="due-date ${isOverdue ? 'overdue' : ''}">📅 ${formatDate(task.dueDate)}</span>` : ''}
            </div>
        </div>
    `;
}

// Task Modal Functions
function openTaskModal(status = 'todo') {
    document.getElementById('modalTitle').textContent = 'Add Task';
    document.getElementById('taskId').value = '';
    document.getElementById('taskStatus').value = status;
    taskForm.reset();
    taskModal.classList.add('show');
}

function closeTaskModal() {
    taskModal.classList.remove('show');
    taskForm.reset();
}

function handleTaskSubmit(e) {
    e.preventDefault();
    
    const taskId = document.getElementById('taskId').value;
    const taskData = {
        id: taskId || generateId(),
        title: document.getElementById('taskTitle').value,
        description: document.getElementById('taskDescription').value,
        priority: document.getElementById('taskPriority').value,
        dueDate: document.getElementById('taskDueDate').value,
        status: document.getElementById('taskStatus').value,
        createdAt: taskId ? tasks.find(t => t.id === taskId).createdAt : new Date().toISOString()
    };
    
    if (taskId) {
        // Update existing task
        const index = tasks.findIndex(t => t.id === taskId);
        tasks[index] = taskData;
    } else {
        // Add new task
        tasks.push(taskData);
    }
    
    saveTasks();
    renderBoard();
    closeTaskModal();
}

function editTask(id) {
    const task = tasks.find(t => t.id === id);
    if (!task) return;
    
    document.getElementById('modalTitle').textContent = 'Edit Task';
    document.getElementById('taskId').value = task.id;
    document.getElementById('taskTitle').value = task.title;
    document.getElementById('taskDescription').value = task.description || '';
    document.getElementById('taskPriority').value = task.priority;
    document.getElementById('taskDueDate').value = task.dueDate || '';
    document.getElementById('taskStatus').value = task.status;
    
    taskModal.classList.add('show');
}

function deleteTask(id) {
    if (!confirm('Are you sure you want to delete this task?')) return;
    
    tasks = tasks.filter(t => t.id !== id);
    saveTasks();
    renderBoard();
}

// Drag and Drop Handlers
function handleDragStart(e) {
    draggedTask = e.target;
    e.target.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/html', e.target.innerHTML);
}

function handleDragEnd(e) {
    e.target.classList.remove('dragging');
    document.querySelectorAll('.tasks').forEach(col => col.classList.remove('drag-over'));
}

function handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    e.currentTarget.classList.add('drag-over');
}

function handleDragLeave(e) {
    e.currentTarget.classList.remove('drag-over');
}

function handleDrop(e) {
    e.preventDefault();
    e.currentTarget.classList.remove('drag-over');
    
    if (!draggedTask) return;
    
    const taskId = draggedTask.dataset.id;
    const newStatus = e.currentTarget.id.replace('tasks-', '');
    
    // Update task status
    const task = tasks.find(t => t.id === taskId);
    if (task) {
        task.status = newStatus;
        saveTasks();
        renderBoard();
    }
}

// Export/Import Functions
function exportBoard() {
    const dataStr = JSON.stringify(tasks, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kanban-board-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);
}

function importBoard(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (event) => {
        try {
            const importedTasks = JSON.parse(event.target.result);
            if (confirm('This will replace all current tasks. Continue?')) {
                tasks = importedTasks;
                saveTasks();
                renderBoard();
                alert('Board imported successfully!');
            }
        } catch (error) {
            alert('Invalid file format!');
        }
    };
    reader.readAsText(file);
    e.target.value = '';
}

// Theme Toggle
function toggleTheme() {
    document.body.classList.toggle('dark-mode');
    const isDark = document.body.classList.contains('dark-mode');
    themeToggle.textContent = isDark ? '☀️' : '🌙';
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
}

function loadTheme() {
    const theme = localStorage.getItem('theme');
    if (theme === 'dark') {
        document.body.classList.add('dark-mode');
        themeToggle.textContent = '☀️';
    }
}

// Utility Functions
function saveTasks() {
    localStorage.setItem('kanbanTasks', JSON.stringify(tasks));
}

function generateId() {
    return 'task_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

function formatDate(dateString) {
    const date = new Date(dateString);
    const today = new Date();
    const diffTime = date - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays < 0) return 'Overdue';
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Tomorrow';
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// Close modal when clicking outside
window.addEventListener('click', (e) => {
    if (e.target === taskModal) {
        closeTaskModal();
    }
});
