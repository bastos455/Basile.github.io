// ===== VARIABLES GLOBALES =====
const joursSemaine = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
const joursAbreges = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
let employes = [];
let activityLog = [];

// ===== INITIALISATION =====
document.addEventListener('DOMContentLoaded', function() {
    // Initialiser la date
    updateCurrentDate();
    
    // Initialiser les composants
    initializeDayCheckboxes();
    initializeScheduleEditor(); // NOUVEAU: Initialiser l'éditeur d'horaire
    loadFromLocalStorage();
    setupEventListeners();
    setupImportFeature();
    
    // Mettre à jour l'interface
    updateEmployeeSelectors();
    updateStats();
    updateEmployeesTable();
    updateActivityLogDisplay();
    
    // Message de bienvenue
    addToActivityLog("Système RH initialisé. Prêt à gérer le personnel hospitalier.");
    afficher("Bienvenue sur RHospital Pro ! Commencez par ajouter un employé ou utilisez les données de démonstration.", "info");
});

// ===== FONCTIONS UTILITAIRES =====
function updateCurrentDate() {
    const now = new Date();
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('current-date').textContent = now.toLocaleDateString('fr-FR', options);
}

function addToActivityLog(message) {
    const now = new Date();
    const timeString = now.getHours().toString().padStart(2, '0') + ':' + 
                      now.getMinutes().toString().padStart(2, '0');
    
    const logEntry = {
        time: timeString,
        message: message,
        timestamp: now.getTime()
    };
    
    activityLog.unshift(logEntry);
    
    // Garder seulement les 50 dernières entrées
    if (activityLog.length > 50) {
        activityLog = activityLog.slice(0, 50);
    }
    
    updateActivityLogDisplay();
    saveToLocalStorage();
}

function updateActivityLogDisplay() {
    const logList = document.getElementById('activity-log');
    const logCount = document.getElementById('log-count');
    
    if (!logList) return;
    
    logList.innerHTML = '';
    logCount.textContent = activityLog.length;
    
    activityLog.forEach(entry => {
        const logItem = document.createElement('li');
        logItem.innerHTML = `
            <i class="fas fa-circle"></i> 
            <span class="log-time">[${entry.time}]</span> 
            ${entry.message}
        `;
        logList.appendChild(logItem);
    });
}

// ===== GESTION DU STOCKAGE LOCAL =====
function saveToLocalStorage() {
    const data = {
        employes: employes,
        activityLog: activityLog.slice(0, 20),
        lastSave: new Date().getTime(),
        version: "1.1" // Mise à jour de la version pour les heures détaillées
    };
    
    try {
        localStorage.setItem('rhHospitalData', JSON.stringify(data));
    } catch (error) {
        console.error("Erreur de sauvegarde:", error);
        afficher("Erreur lors de la sauvegarde des données", "error");
    }
}

function loadFromLocalStorage() {
    try {
        const savedData = localStorage.getItem('rhHospitalData');
        if (savedData) {
            const data = JSON.parse(savedData);
            employes = data.employes || [];
            activityLog = data.activityLog || [];
            
            // Migration: s'assurer que tous les employés ont la propriété horaireDetaille
            employes.forEach(emp => {
                if (!emp.horaireDetaille) {
                    emp.horaireDetaille = null;
                }
                // Migration: calculer les heures totales si non présentes
                if (emp.horaireDetaille && !emp.totalHeuresHebdo) {
                    updateEmployeeHours(emp);
                }
            });
            
            if (employes.length === 0) {
                setTimeout(addDemoEmployees, 1000);
            }
        } else {
            addDemoEmployees();
        }
    } catch (error) {
        console.error("Erreur de chargement:", error);
        addDemoEmployees();
    }
}

function clearAllData() {
    if (confirm("Êtes-vous sûr de vouloir effacer toutes les données ? Cette action est irréversible.")) {
        employes = [];
        activityLog = [];
        
        localStorage.removeItem('rhHospitalData');
        
        updateEmployeeSelectors();
        updateStats();
        updateEmployeesTable();
        updateActivityLogDisplay();
        
        afficher("Toutes les données ont été effacées", "success");
        addToActivityLog("Toutes les données ont été effacées");
    }
}

// ===== GESTION DES EMPLOYÉS =====
function enregEmploye() {
    const nom = document.getElementById("nom").value.trim();
    const age = parseInt(document.getElementById("age").value);
    const salaire = parseFloat(document.getElementById("salaire").value);
    const poste = document.getElementById("poste").value;
    const service = document.getElementById("service").value;

    // Validation
    if (!nom || !age || !salaire || !poste) {
        afficher("Veuillez remplir tous les champs obligatoires (*)", "error");
        highlightInvalidFields(['nom', 'age', 'salaire', 'poste']);
        return;
    }

    if (age < 18 || age > 70) {
        afficher("L'âge doit être compris entre 18 et 70 ans", "error");
        document.getElementById("age").focus();
        return;
    }

    if (salaire < 0) {
        afficher("Le salaire doit être positif", "error");
        document.getElementById("salaire").focus();
        return;
    }

    if (employes.some(e => e.nom.toLowerCase() === nom.toLowerCase())) {
        afficher("Un employé avec ce nom existe déjà", "error");
        document.getElementById("nom").focus();
        return;
    }

    // Créer le nouvel employé
    const nouvelEmploye = {
        id: generateId(),
        nom: nom,
        age: age,
        salaire: salaire,
        poste: poste,
        service: service || "Non spécifié",
        horaire: [],
        horaireDetaille: null, // NOUVEAU: horaire détaillé
        totalHeuresHebdo: "0h", // NOUVEAU: total heures
        conges: [],
        congesDetails: [],
        dateEmbauche: new Date().toISOString().split('T')[0],
        statut: "Actif"
    };

    employes.push(nouvelEmploye);
    
    // Réinitialiser le formulaire
    document.getElementById("nom").value = '';
    document.getElementById("age").value = '';
    document.getElementById("salaire").value = '';
    document.getElementById("poste").value = '';
    document.getElementById("service").value = '';
    
    // Mettre à jour l'interface
    updateEmployeeSelectors();
    updateStats();
    updateEmployeesTable();
    
    // Afficher le résultat
    afficher(`<strong>${nom}</strong> a été enregistré avec succès en tant que ${poste}`, "success");
    addToActivityLog(`Nouvel employé ajouté: ${nom} (${poste})`);
    
    // Sauvegarder
    saveToLocalStorage();
}

function generateId() {
    return 'emp_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

function highlightInvalidFields(fieldIds) {
    fieldIds.forEach(id => {
        const field = document.getElementById(id);
        if (field && !field.value.trim()) {
            field.style.borderColor = '#e74c3c';
            field.style.boxShadow = '0 0 0 3px rgba(231, 76, 60, 0.1)';
            
            setTimeout(() => {
                field.style.borderColor = '';
                field.style.boxShadow = '';
            }, 3000);
        }
    });
}

// ===== GESTION DES HORAIRES (ANCIENNE VERSION - SIMPLE) =====
function initializeDayCheckboxes() {
    const container = document.getElementById('days-container');
    if (!container) return;
    
    container.innerHTML = '';
    
    joursSemaine.forEach((jour, index) => {
        const dayDiv = document.createElement('div');
        dayDiv.className = 'day-checkbox';
        dayDiv.innerHTML = `
            <span>${jour.charAt(0)}</span>
            <small>${joursAbreges[index]}</small>
            <input type="checkbox" value="${jour}">
        `;
        
        dayDiv.addEventListener('click', function(e) {
            if (e.target.type !== 'checkbox') {
                const checkbox = this.querySelector('input');
                checkbox.checked = !checkbox.checked;
                this.classList.toggle('active', checkbox.checked);
            }
        });
        
        container.appendChild(dayDiv);
    });
}

function defHoraire() {
    const nom = document.getElementById("nomHoraire").value;
    if (!nom) {
        afficher("Veuillez sélectionner un employé", "error");
        return;
    }
    
    const employe = employes.find(e => e.nom === nom);
    if (!employe) {
        afficher("Employé introuvable", "error");
        return;
    }

    const checkboxes = document.querySelectorAll('#days-container input[type="checkbox"]:checked');
    
    if (checkboxes.length === 0) {
        afficher("Veuillez sélectionner au moins un jour de travail", "error");
        return;
    }
    
    const horaire = Array.from(checkboxes).map(cb => cb.value);
    
    // Vérifier les conflits avec les congés
    const conflits = horaire.filter(jour => employe.conges.includes(jour));
    if (conflits.length > 0) {
        afficher(`Attention: ${nom} a des congés prévus les jours suivants: ${conflits.join(', ')}`, "warning");
    }
    
    employe.horaire = horaire;
    
    // Réinitialiser l'interface
    document.querySelectorAll('#days-container input[type="checkbox"]').forEach(cb => {
        cb.checked = false;
        cb.parentElement.classList.remove('active');
    });
    
    document.getElementById("nomHoraire").value = "";
    
    // Mettre à jour
    updateStats();
    updateEmployeesTable();
    
    afficher(`Horaire défini pour <strong>${nom}</strong>: ${horaire.join(', ')}`, "success");
    addToActivityLog(`Horaire mis à jour pour ${nom}: ${horaire.length} jour(s)`);
    
    saveToLocalStorage();
}

// ===== GESTION DES HORAIRES DÉTAILLÉS (NOUVEAU) =====
function initializeScheduleEditor() {
    const container = document.getElementById('schedule-days-container');
    if (!container) return;
    
    // Créer les lignes pour chaque jour
    joursSemaine.forEach((jour, index) => {
        const dayRow = document.createElement('div');
        dayRow.className = 'schedule-day-row';
        dayRow.innerHTML = `
            <div class="day-name">
                <i class="fas fa-calendar-day"></i>
                ${jour}
            </div>
            <div class="time-input-wrapper">
                <input type="time" id="heure-debut-${index}" class="time-input" value="08:00" onchange="calculateDuration(${index})">
            </div>
            <div class="time-input-wrapper">
                <input type="time" id="heure-fin-${index}" class="time-input" value="17:00" onchange="calculateDuration(${index})">
            </div>
            <div class="duration-display" id="duration-${index}">8h 00min</div>
            <div class="day-checkbox">
                <input type="checkbox" id="day-active-${index}" onchange="updateScheduleSummary()">
            </div>
        `;
        container.appendChild(dayRow);
    });
}

function calculateDuration(dayIndex) {
    const startInput = document.getElementById(`heure-debut-${dayIndex}`);
    const endInput = document.getElementById(`heure-fin-${dayIndex}`);
    const durationDisplay = document.getElementById(`duration-${dayIndex}`);
    
    if (!startInput.value || !endInput.value) {
        durationDisplay.textContent = "0h 00min";
        return;
    }
    
    const startTime = timeStringToMinutes(startInput.value);
    const endTime = timeStringToMinutes(endInput.value);
    
    if (endTime <= startTime) {
        // Si l'heure de fin est avant l'heure de début, on suppose que c'est le lendemain
        const duration = (24 * 60 - startTime) + endTime;
        const hours = Math.floor(duration / 60);
        const minutes = duration % 60;
        durationDisplay.textContent = `${hours}h ${minutes.toString().padStart(2, '0')}min`;
    } else {
        const duration = endTime - startTime;
        const hours = Math.floor(duration / 60);
        const minutes = duration % 60;
        durationDisplay.textContent = `${hours}h ${minutes.toString().padStart(2, '0')}min`;
    }
    
    updateScheduleSummary();
}

function timeStringToMinutes(timeString) {
    const [hours, minutes] = timeString.split(':').map(Number);
    return hours * 60 + minutes;
}

function minutesToTimeString(minutes) {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
}

function updateScheduleSummary() {
    let selectedDays = 0;
    let totalMinutes = 0;
    
    for (let i = 0; i < 7; i++) {
        const checkbox = document.getElementById(`day-active-${i}`);
        if (checkbox && checkbox.checked) {
            selectedDays++;
            
            const startInput = document.getElementById(`heure-debut-${i}`);
            const endInput = document.getElementById(`heure-fin-${i}`);
            
            if (startInput.value && endInput.value) {
                const startTime = timeStringToMinutes(startInput.value);
                const endTime = timeStringToMinutes(endInput.value);
                
                if (endTime > startTime) {
                    totalMinutes += (endTime - startTime);
                } else {
                    // Travailler jusqu'au lendemain
                    totalMinutes += (24 * 60 - startTime) + endTime;
                }
            }
        }
    }
    
    const totalHours = Math.floor(totalMinutes / 60);
    const totalMins = totalMinutes % 60;
    const avgMinutes = selectedDays > 0 ? Math.floor(totalMinutes / selectedDays) : 0;
    const avgHours = Math.floor(avgMinutes / 60);
    const avgMins = avgMinutes % 60;
    
    // Mettre à jour l'affichage
    document.getElementById('selected-days-count').textContent = selectedDays;
    document.getElementById('total-hours-display').textContent = `${totalHours}h ${totalMins.toString().padStart(2, '0')}min`;
    document.getElementById('hours-per-day').textContent = selectedDays > 0 ? `${avgHours}h ${avgMins.toString().padStart(2, '0')}min` : "0h 00min";
}

function loadEmployeeSchedule() {
    const nom = document.getElementById("nomHoraire").value;
    if (!nom) {
        resetScheduleForm();
        return;
    }
    
    const employe = employes.find(e => e.nom === nom);
    if (!employe) return;
    
    // Réinitialiser le formulaire
    resetScheduleForm();
    
    // Charger l'horaire détaillé si existant
    if (employe.horaireDetaille) {
        employe.horaireDetaille.forEach((daySchedule, index) => {
            if (daySchedule) {
                const checkbox = document.getElementById(`day-active-${index}`);
                const startInput = document.getElementById(`heure-debut-${index}`);
                const endInput = document.getElementById(`heure-fin-${index}`);
                
                if (checkbox && startInput && endInput) {
                    checkbox.checked = true;
                    startInput.value = daySchedule.start || "08:00";
                    endInput.value = daySchedule.end || "17:00";
                    
                    // Mettre à jour l'affichage de la durée
                    calculateDuration(index);
                }
            }
        });
    } else if (employe.horaire && employe.horaire.length > 0) {
        // Si l'employé a un horaire simple, le charger
        employe.horaire.forEach(jour => {
            const index = joursSemaine.indexOf(jour);
            if (index !== -1) {
                const checkbox = document.getElementById(`day-active-${index}`);
                if (checkbox) {
                    checkbox.checked = true;
                    calculateDuration(index);
                }
            }
        });
    }
    
    updateScheduleSummary();
}

function resetScheduleForm() {
    // Réinitialiser toutes les cases et heures
    for (let i = 0; i < 7; i++) {
        const checkbox = document.getElementById(`day-active-${i}`);
        const startInput = document.getElementById(`heure-debut-${i}`);
        const endInput = document.getElementById(`heure-fin-${i}`);
        
        if (checkbox) checkbox.checked = false;
        if (startInput) startInput.value = "08:00";
        if (endInput) endInput.value = "17:00";
        
        calculateDuration(i);
    }
    
    updateScheduleSummary();
}

function defHoraireDetaille() {
    const nom = document.getElementById("nomHoraire").value;
    if (!nom) {
        afficher("Veuillez sélectionner un employé", "error");
        return;
    }
    
    const employe = employes.find(e => e.nom === nom);
    if (!employe) {
        afficher("Employé introuvable", "error");
        return;
    }
    
    // Récupérer les données de l'horaire
    const horaireDetaille = [];
    const joursTravailles = [];
    let totalMinutes = 0;
    
    for (let i = 0; i < 7; i++) {
        const checkbox = document.getElementById(`day-active-${i}`);
        const startInput = document.getElementById(`heure-debut-${i}`);
        const endInput = document.getElementById(`heure-fin-${i}`);
        
        if (checkbox && checkbox.checked) {
            const jour = joursSemaine[i];
            joursTravailles.push(jour);
            
            const startTime = startInput.value || "08:00";
            const endTime = endInput.value || "17:00";
            const startMinutes = timeStringToMinutes(startTime);
            const endMinutes = timeStringToMinutes(endTime);
            
            let duration;
            if (endMinutes > startMinutes) {
                duration = endMinutes - startMinutes;
            } else {
                // Travailler jusqu'au lendemain
                duration = (24 * 60 - startMinutes) + endMinutes;
            }
            
            horaireDetaille[i] = {
                jour: jour,
                start: startTime,
                end: endTime,
                duration: duration
            };
            
            totalMinutes += duration;
        } else {
            horaireDetaille[i] = null;
        }
    }
    
    if (joursTravailles.length === 0) {
        afficher("Veuillez sélectionner au moins un jour de travail", "error");
        return;
    }
    
    // Mettre à jour l'employé
    employe.horaire = joursTravailles;
    employe.horaireDetaille = horaireDetaille;
    
    // Calculer et mettre à jour les heures totales
    updateEmployeeHours(employe);
    
    // Réinitialiser le formulaire
    document.getElementById("nomHoraire").value = "";
    resetScheduleForm();
    
    // Mettre à jour l'interface
    updateStats();
    updateEmployeesTable();
    
    // Afficher le résultat
    const heuresTotales = employe.totalHeuresHebdo;
    afficher(`<strong>Horaire défini pour ${nom}</strong><br>
             <br><strong>Jours:</strong> ${joursTravailles.join(', ')}
             <br><strong>Total hebdomadaire:</strong> ${heuresTotales}
             <br><br>Les heures détaillées sont maintenant visibles dans la liste des employés.`, "success");
    
    addToActivityLog(`Horaire détaillé défini pour ${nom}: ${joursTravailles.length} jour(s), ${heuresTotales}/semaine`);
    
    saveToLocalStorage();
}

function updateEmployeeHours(employe) {
    if (!employe.horaireDetaille) {
        employe.totalHeuresHebdo = "0h";
        return;
    }
    
    let totalMinutes = 0;
    
    employe.horaireDetaille.forEach(daySchedule => {
        if (daySchedule && daySchedule.duration) {
            totalMinutes += daySchedule.duration;
        }
    });
    
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    
    if (minutes > 0) {
        employe.totalHeuresHebdo = `${hours}h${minutes}`;
    } else {
        employe.totalHeuresHebdo = `${hours}h`;
    }
}

// ===== GESTION DES CONGÉS =====
function demanderConge() {
    const nom = document.getElementById("nomConge").value;
    const jour = document.getElementById("jourConge").value;
    const typeConge = document.getElementById("typeConge").value;

    if (!nom || !jour) {
        afficher("Veuillez sélectionner un employé et un jour", "error");
        return;
    }

    const employe = employes.find(e => e.nom === nom);
    if (!employe) {
        afficher("Employé introuvable", "error");
        return;
    }

    if (employe.horaire.length === 0) {
        afficher("Cet employé n'a pas encore d'horaire défini", "error");
        return;
    }

    if (!employe.horaire.includes(jour)) {
        afficher(`${nom} ne travaille pas le ${jour}`, "warning");
        return;
    }

    if (employe.conges.includes(jour)) {
        afficher(`${nom} a déjà un congé le ${jour}`, "error");
        return;
    }

    // Ajouter le congé
    employe.conges.push(jour);
    employe.congesDetails.push({
        jour: jour,
        type: typeConge,
        date: new Date().toISOString(),
        statut: "Approuvé"
    });

    // Réinitialiser
    document.getElementById("nomConge").value = "";
    document.getElementById("jourConge").value = "";
    document.getElementById("typeConge").value = "Congé annuel";

    // Mettre à jour
    updateStats();
    updateEmployeesTable();

    afficher(`Congé accordé à <strong>${nom}</strong> pour le ${jour} (${typeConge})`, "success");
    addToActivityLog(`Congé accordé: ${nom} - ${jour} (${typeConge})`);

    saveToLocalStorage();
}

// ===== FONCTIONS DE VÉRIFICATION =====
function verEmpTravail() {
    const jour = document.getElementById("jourTravail").value;
    if (!jour) {
        afficher("Veuillez sélectionner un jour", "error");
        return;
    }

    const employesTravail = employes.filter(emp => 
        emp.horaire.includes(jour) && !emp.conges.includes(jour)
    );

    const employesConges = employes.filter(emp => 
        emp.conges.includes(jour)
    );

    let message = `<h4>Planning du ${jour}</h4>`;
    
    if (employesTravail.length > 0) {
        message += `<p><strong>En service (${employesTravail.length}) :</strong></p>`;
        
        employesTravail.forEach(emp => {
            // Trouver les heures pour ce jour
            let heuresDetail = "";
            if (emp.horaireDetaille) {
                const dayIndex = joursSemaine.indexOf(jour);
                if (dayIndex !== -1 && emp.horaireDetaille[dayIndex]) {
                    const daySchedule = emp.horaireDetaille[dayIndex];
                    heuresDetail = `<br><small>${daySchedule.start} - ${daySchedule.end} (${Math.floor(daySchedule.duration / 60)}h${daySchedule.duration % 60 > 0 ? daySchedule.duration % 60 : ''})</small>`;
                }
            }
            
            message += `<p><strong>${emp.nom}</strong> - ${emp.poste}${heuresDetail}</p>`;
        });
    } else {
        message += '<p>Aucun employé ne travaille ce jour.</p>';
    }

    if (employesConges.length > 0) {
        message += `<p><strong>En congé (${employesConges.length}) :</strong></p>`;
        employesConges.forEach(emp => {
            const congeDetail = emp.congesDetails.find(c => c.jour === jour);
            message += `<p>${emp.nom} - ${congeDetail ? congeDetail.type : 'Congé'}</p>`;
        });
    }

    afficher(message, "info");
    addToActivityLog(`Vérification planning: ${jour} - ${employesTravail.length} employé(s) en service`);
    
    document.getElementById("jourTravail").value = "";
}

function calcSalaire() {
    const nom = document.getElementById("nomSalaire").value;
    if (!nom) {
        afficher("Veuillez sélectionner un employé", "error");
        return;
    }
    
    const employe = employes.find(e => e.nom === nom);
    if (!employe) {
        afficher("Employé introuvable", "error");
        return;
    }

    const joursTravail = employe.horaire.length;
    const joursConges = employe.conges.length;
    const joursEffectifs = joursTravail - joursConges;
    
    // Calculer les heures totales travaillées
    let heuresTotales = "Non défini";
    if (employe.totalHeuresHebdo) {
        heuresTotales = employe.totalHeuresHebdo + "/semaine";
    }
    
    let message = `
        <div style="text-align: center;">
            <h3>Fiche de salaire</h3>
            <p><strong>${employe.nom}</strong></p>
            <p>${employe.poste} - ${employe.service}</p>
            <hr>
            <div style="font-size: 2.5rem; color: #27ae60; margin: 1rem 0;">
                ${employe.salaire.toFixed(2)} RWF
            </div>
            <p><small>Salaire net mensuel</small></p>
            <hr>
            <div style="display: flex; justify-content: space-around; margin-top: 1rem; flex-wrap: wrap;">
                <div>
                    <p><strong>${joursTravail}</strong></p>
                    <small>Jours travaillés</small>
                </div>
                <div>
                    <p><strong>${joursConges}</strong></p>
                    <small>Jours de congé</small>
                </div>
                <div>
                    <p><strong>${joursEffectifs}</strong></p>
                    <small>Jours effectifs</small>
                </div>
                <div>
                    <p><strong>${heuresTotales}</strong></p>
                    <small>Heures/semaine</small>
                </div>
            </div>
        </div>
    `;

    afficher(message, "success");
    addToActivityLog(`Consultation salaire: ${nom} - ${employe.salaire}RWF`);
    
    document.getElementById("nomSalaire").value = "";
}

// ===== MISE À JOUR DE L'INTERFACE =====
function updateEmployeeSelectors() {
    const selectors = ['nomHoraire', 'nomConge', 'nomSalaire'];
    
    selectors.forEach(selectorId => {
        const select = document.getElementById(selectorId);
        if (!select) return;
        
        const currentValue = select.value;
        select.innerHTML = '<option value="">-- Choisir un employé --</option>';
        
        employes.forEach(emp => {
            const option = document.createElement('option');
            option.value = emp.nom;
            option.textContent = `${emp.nom} (${emp.poste})`;
            select.appendChild(option);
        });
        
        // Restaurer la valeur précédente si possible
        if (currentValue && employes.some(e => e.nom === currentValue)) {
            select.value = currentValue;
        }
    });
}

function updateStats() {
    // Total employés
    document.getElementById('total-employees').textContent = employes.length;
    
    // Employés en service aujourd'hui
    const today = new Date().toLocaleDateString('fr-FR', { weekday: 'long' });
    const workingToday = employes.filter(emp => 
        emp.horaire.includes(today) && !emp.conges.includes(today)
    ).length;
    document.getElementById('working-today').textContent = workingToday;
    
    // Employés en congé cette semaine
    let onLeaveThisWeek = 0;
    employes.forEach(emp => {
        if (emp.conges.length > 0) {
            onLeaveThisWeek++;
        }
    });
    document.getElementById('on-leave').textContent = onLeaveThisWeek;
    
    // Calculer les heures totales travaillées par tous les employés
    let totalHeuresSemaine = 0;
    employes.forEach(emp => {
        if (emp.horaireDetaille) {
            emp.horaireDetaille.forEach(day => {
                if (day && day.duration) {
                    totalHeuresSemaine += day.duration;
                }
            });
        }
    });
    
    const heuresTotales = Math.floor(totalHeuresSemaine / 60);
    
    // Demandes en attente (simulées)
    const openRequests = employes.length > 0 ? Math.min(employes.length, Math.floor(Math.random() * 5) + 1) : 0;
    document.getElementById('open-requests').textContent = openRequests;
    
    // Mettre à jour la table
    updateEmployeesTable();
}

function updateEmployeesTable() {
    const tbody = document.getElementById('employees-list');
    if (!tbody) return;
    
    tbody.innerHTML = '';
    
    if (employes.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8" style="text-align: center; padding: 3rem; color: #7f8c8d;">
                    <i class="fas fa-users" style="font-size: 2rem; margin-bottom: 1rem; display: block;"></i>
                    Aucun employé enregistré pour le moment
                    <br>
                    <button onclick="addDemoEmployees()" class="btn" style="margin-top: 1rem; padding: 0.5rem 1rem;">
                        <i class="fas fa-vial"></i> Ajouter des données de démonstration
                    </button>
                </td>
            </tr>
        `;
        return;
    }
    
    employes.forEach(emp => {
        const row = document.createElement('tr');
        
        // Déterminer le statut
        const today = new Date().toLocaleDateString('fr-FR', { weekday: 'long' });
        let statutBadge = '';
        let statutText = '';
        
        if (emp.conges.includes(today)) {
            statutBadge = 'status-badge warning';
            statutText = 'En congé';
        } else if (emp.horaire.includes(today)) {
            statutBadge = 'status-badge success';
            statutText = 'En service';
        } else {
            statutBadge = 'status-badge info';
            statutText = 'Repos';
        }
        
        // Générer l'affichage des heures détaillées
        let heuresDisplay = '<em style="color: #95a5a6;">Non défini</em>';
        if (emp.horaireDetaille) {
            const joursAvecHeures = emp.horaireDetaille.filter(day => day !== null);
            if (joursAvecHeures.length > 0) {
                heuresDisplay = '<div style="font-size: 0.85rem;">';
                
                // Afficher seulement 2-3 jours pour ne pas surcharger
                const joursToShow = joursAvecHeures.slice(0, 3);
                
                joursToShow.forEach(daySchedule => {
                    const hours = Math.floor(daySchedule.duration / 60);
                    const minutes = daySchedule.duration % 60;
                    heuresDisplay += `<div>${daySchedule.jour.substring(0, 3)}: ${daySchedule.start} - ${daySchedule.end}</div>`;
                });
                
                if (joursAvecHeures.length > 3) {
                    heuresDisplay += `<div>+ ${joursAvecHeures.length - 3} jour(s)</div>`;
                }
                
                if (emp.totalHeuresHebdo) {
                    heuresDisplay += `<div style="font-weight: 600; margin-top: 0.25rem;">Total: ${emp.totalHeuresHebdo}/sem</div>`;
                }
                
                heuresDisplay += '</div>';
            }
        } else if (emp.horaire.length > 0) {
            // Afficher l'ancien format simple
            heuresDisplay = `<div style="font-size: 0.85rem;">
                ${emp.horaire.map(j => j.substring(0, 3)).join(', ')}
                <div style="font-weight: 600; margin-top: 0.25rem;">${emp.horaire.length} jour(s)</div>
            </div>`;
        }
        
        row.innerHTML = `
            <td><strong>${emp.nom}</strong><br><small>${emp.service}</small></td>
            <td>${emp.age} ans</td>
            <td>${emp.poste}</td>
            <td>${emp.salaire.toFixed(2)} RWF</td>
            <td>${emp.horaire.length > 0 ? emp.horaire.map(j => j.substring(0, 3)).join(', ') : '<em style="color: #95a5a6;">Non défini</em>'}</td>
            <td>${heuresDisplay}</td>
            <td><span class="${statutBadge}">${statutText}</span></td>
            <td>
                <button class="btn-icon" onclick="editEmployee('${emp.id}')" title="Modifier">
                    <i class="fas fa-edit"></i>
                </button>
                <button class="btn-icon" onclick="deleteEmployee('${emp.id}')" title="Supprimer">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        `;
        
        tbody.appendChild(row);
    });
}

// ===== DONNÉES DE DÉMONSTRATION =====
function addDemoEmployees() {
    // Vérifier si des employés existent déjà
    if (employes.length > 0 && !confirm("Voulez-vous ajouter les employés de démonstration ? Les données existantes seront conservées.")) {
        return;
    }
    
    const demoEmployees = [
        { 
            id: generateId(),
            nom: "Dr. Al Bastos", 
            age: 42, 
            salaire: 420000, 
            poste: "Médecin",
            service: "Urgences",
            horaire: ["Lundi", "Mardi", "Jeudi", "Vendredi"],
            horaireDetaille: [
                { jour: "Lundi", start: "08:00", end: "12:00", duration: 240 },
                { jour: "Lundi", start: "14:00", end: "18:00", duration: 240 },
                { jour: "Mardi", start: "09:00", end: "17:00", duration: 480 },
                null, // Mercredi
                { jour: "Jeudi", start: "08:30", end: "12:30", duration: 240 },
                { jour: "Jeudi", start: "13:30", end: "17:30", duration: 240 },
                { jour: "Vendredi", start: "07:00", end: "15:00", duration: 480 },
                null, // Samedi
                null  // Dimanche
            ],
            totalHeuresHebdo: "32h",
            conges: [],
            congesDetails: [],
            dateEmbauche: "2022-01-15",
            statut: "Actif"
        },
        { 
            id: generateId(),
            nom: "Inf. Igiraneza", 
            age: 34, 
            salaire: 2800000, 
            poste: "Infirmier",
            service: "Pédiatrie",
            horaire: ["Lundi", "Mercredi", "Vendredi", "Dimanche"],
            horaireDetaille: [
                { jour: "Lundi", start: "06:00", end: "14:00", duration: 480 },
                null, // Mardi
                { jour: "Mercredi", start: "14:00", end: "22:00", duration: 480 },
                null, // Jeudi
                { jour: "Vendredi", start: "06:00", end: "14:00", duration: 480 },
                null, // Samedi
                { jour: "Dimanche", start: "08:00", end: "16:00", duration: 480 }
            ],
            totalHeuresHebdo: "32h",
            conges: [],
            congesDetails: [],
            dateEmbauche: "2023-02-20",
            statut: "Actif"
        },
        { 
            id: generateId(),
            nom: "Sec. Jean pierre Gatwe", 
            age: 45, 
            salaire: 22000000, 
            poste: "Secrétaire",
            service: "Administration",
            horaire: ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi"],
            horaireDetaille: [
                { jour: "Lundi", start: "09:00", end: "12:30", duration: 210 },
                { jour: "Lundi", start: "13:30", end: "17:30", duration: 240 },
                { jour: "Mardi", start: "09:00", end: "12:30", duration: 210 },
                { jour: "Mardi", start: "13:30", end: "17:30", duration: 240 },
                { jour: "Mercredi", start: "09:00", end: "12:30", duration: 210 },
                { jour: "Mercredi", start: "13:30", end: "17:30", duration: 240 },
                { jour: "Jeudi", start: "09:00", end: "12:30", duration: 210 },
                { jour: "Jeudi", start: "13:30", end: "17:30", duration: 240 },
                { jour: "Vendredi", start: "09:00", end: "12:30", duration: 210 },
                { jour: "Vendredi", start: "13:30", end: "17:00", duration: 210 },
                null, // Samedi
                null  // Dimanche
            ],
            totalHeuresHebdo: "36h30",
            conges: [],
            congesDetails: [],
            dateEmbauche: "2020-11-30",
            statut: "Actif"
        }
    ];
    
    // Ne pas ajouter de doublons
    demoEmployees.forEach(demoEmp => {
        if (!employes.some(emp => emp.nom === demoEmp.nom)) {
            employes.push(demoEmp);
        }
    });
    
    updateEmployeeSelectors();
    updateStats();
    updateEmployeesTable();
    
    afficher(`${demoEmployees.length} employés de démonstration ajoutés avec leurs horaires respectifs`, "success");
    addToActivityLog("Données de démonstration avec horaires ajoutées");
    
    saveToLocalStorage();
}
function exportData() {
    if (employes.length === 0) {
        afficher("Aucune donnée à exporter", "warning");
        return;
    }
    
    const data = {
        employes: employes,
        exportDate: new Date().toISOString(),
        version: "1.1" // Mise à jour de la version
    };
    
    const dataStr = JSON.stringify(data, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
    
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', `rh-hospital-export-${new Date().toISOString().split('T')[0]}.json`);
    linkElement.click();
    
    afficher("Données exportées avec succès (incluant les heures détaillées)", "success");
    addToActivityLog("Données exportées au format JSON");
}

function setupImportFeature() {
    const importFile = document.getElementById('importFile');
    const importNavItem = document.getElementById('import-nav-item');
    
    if (!importFile || !importNavItem) return;
    
    importNavItem.addEventListener('click', function(e) {
        if (e.target !== importFile) {
            importFile.click();
        }
    });
    
    importFile.addEventListener('change', function(event) {
        const file = event.target.files[0];
        if (!file) return;
        
        if (!confirm("L'importation écrasera les données actuelles. Continuer ?")) {
            event.target.value = '';
            return;
        }
        
        const reader = new FileReader();
        reader.onload = function(e) {
            try {
                const importedData = JSON.parse(e.target.result);
                
                if (!importedData.employes || !Array.isArray(importedData.employes)) {
                    throw new Error("Format de fichier invalide");
                }
                
                employes = importedData.employes;
                
                // Migration: s'assurer que tous les employés ont les nouvelles propriétés
                employes.forEach(emp => {
                    if (!emp.horaireDetaille) emp.horaireDetaille = null;
                    if (!emp.totalHeuresHebdo && emp.horaireDetaille) {
                        updateEmployeeHours(emp);
                    }
                });
                
                updateEmployeeSelectors();
                updateStats();
                updateEmployeesTable();
                
                afficher(`${employes.length} employés importés avec succès`, "success");
                addToActivityLog(`Données importées: ${employes.length} employés`);
                
                saveToLocalStorage();
                
            } catch (error) {
                afficher("Erreur lors de l'importation: fichier JSON invalide", "error");
                console.error("Import error:", error);
            }
            
            event.target.value = '';
        };
        
        reader.onerror = function() {
            afficher("Erreur de lecture du fichier", "error");
            event.target.value = '';
        };
        
        reader.readAsText(file);
    });
}

// ===== FONCTIONS D'AFFICHAGE =====
function afficher(message, type = 'info') {
    const output = document.getElementById('output');
    if (!output) return;
    
    let icon = 'info-circle';
    let color = '#3498db';
    let titre = 'Information';
    
    switch(type) {
        case 'success':
            icon = 'check-circle';
            color = '#27ae60';
            titre = 'Succès';
            break;
        case 'error':
            icon = 'exclamation-circle';
            color = '#e74c3c';
            titre = 'Erreur';
            break;
        case 'warning':
            icon = 'exclamation-triangle';
            color = '#f39c12';
            titre = 'Attention';
            break;
    }
    
    output.innerHTML = `
        <div class="message-content" style="text-align: center; padding: 2rem;">
            <i class="fas fa-${icon}" style="font-size: 3rem; color: ${color}; margin-bottom: 1rem;"></i>
            <h3 style="color: ${color}; margin-bottom: 0.5rem;">${titre}</h3>
            <div style="font-size: 1.1rem; text-align: left; background: rgba(0,0,0,0.03); padding: 1rem; border-radius: 8px; margin-top: 1rem;">
                ${message}
            </div>
        </div>
    `;
    
    // Faire défiler vers la zone de résultat
    output.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function clearOutput() {
    const output = document.getElementById('output');
    if (output) {
        output.innerHTML = `
            <div class="welcome-message">
                <i class="fas fa-heartbeat"></i>
                <h3>Zone de résultat</h3>
                <p>Les résultats de vos actions apparaîtront ici.</p>
            </div>
        `;
    }
    addToActivityLog("Zone de résultat effacée");
}

function clearActivityLog() {
    if (confirm("Effacer tout le journal d'activité ?")) {
        activityLog = [];
        updateActivityLogDisplay();
        afficher("Journal d'activité effacé", "success");
    }
}

// ===== GESTION DES ÉVÉNEMENTS =====
function setupEventListeners() {
    // Pré-remplir les jours lorsqu'un employé est sélectionné (ancien système)
    document.getElementById('nomHoraire').addEventListener('change', function() {
        const nom = this.value;
        if (!nom) return;
        
        const employe = employes.find(e => e.nom === nom);
        if (!employe) return;
        
        document.querySelectorAll('#days-container input[type="checkbox"]').forEach(cb => {
            const isChecked = employe.horaire.includes(cb.value);
            cb.checked = isChecked;
            cb.parentElement.classList.toggle('active', isChecked);
        });
    });
    
    // Raccourcis clavier
    document.addEventListener('keydown', function(e) {
        // Ctrl+S pour sauvegarder
        if ((e.ctrlKey || e.metaKey) && e.key === 's') {
            e.preventDefault();
            saveToLocalStorage();
            afficher("Données sauvegardées", "success");
        }
        
        // Ctrl+D pour données démo
        if ((e.ctrlKey || e.metaKey) && e.key === 'd') {
            e.preventDefault();
            addDemoEmployees();
        }
        
        // Ctrl+E pour exporter
        if ((e.ctrlKey || e.metaKey) && e.key === 'e') {
            e.preventDefault();
            exportData();
        }
        
        // Ctrl+H pour horaire détaillé
        if ((e.ctrlKey || e.metaKey) && e.key === 'h') {
            e.preventDefault();
            // Focus sur le sélecteur d'employé dans l'horaire détaillé
            document.getElementById('nomHoraire').focus();
        }
    });
    
    // Validation en temps réel
    document.getElementById('nom').addEventListener('input', function() {
        this.style.borderColor = '';
    });
    
    document.getElementById('age').addEventListener('input', function() {
        const age = parseInt(this.value);
        if (age < 18 || age > 70) {
            this.style.borderColor = '#f39c12';
        } else {
            this.style.borderColor = '';
        }
    });
    
    // Écouteurs pour les champs d'heure
    for (let i = 0; i < 7; i++) {
        const startInput = document.getElementById(`heure-debut-${i}`);
        const endInput = document.getElementById(`heure-fin-${i}`);
        
        if (startInput && endInput) {
            startInput.addEventListener('change', function() {
                calculateDuration(i);
            });
            endInput.addEventListener('change', function() {
                calculateDuration(i);
            });
        }
    }
}

// ===== FONCTIONS SUPPLEMENTAIRES =====
function editEmployee(id) {
    const emp = employes.find(e => e.id === id);
    if (!emp) return;
    
    // Pré-remplir le formulaire
    document.getElementById('nom').value = emp.nom;
    document.getElementById('age').value = emp.age;
    document.getElementById('salaire').value = emp.salaire;
    document.getElementById('poste').value = emp.poste;
    document.getElementById('service').value = emp.service;
    
    // Changer le texte du bouton
    const btn = document.getElementById('btn-add-employee');
    btn.innerHTML = '<i class="fas fa-save"></i> Mettre à jour';
    btn.onclick = function() {
        updateEmployee(id);
    };
    
    afficher(`Modification de <strong>${emp.nom}</strong>. Modifiez les champs et cliquez sur "Mettre à jour".`, "info");
}

function updateEmployee(id) {
    const empIndex = employes.findIndex(e => e.id === id);
    if (empIndex === -1) return;
    
    const nom = document.getElementById("nom").value.trim();
    const age = parseInt(document.getElementById("age").value);
    const salaire = parseInt(document.getElementById("salaire").value);
    const poste = document.getElementById("poste").value;
    const service = document.getElementById("service").value;
    
    // Validation
    if (!nom || !age || !salaire || !poste) {
        afficher("Veuillez remplir tous les champs obligatoires", "error");
        return;
    }
    
    employes[empIndex] = {
        ...employes[empIndex],
        nom: nom,
        age: age,
        salaire: salaire,
        poste: poste,
        service: service
    };
    
    // Réinitialiser
    document.getElementById("nom").value = '';
    document.getElementById("age").value = '';
    document.getElementById("salaire").value = '';
    document.getElementById("poste").value = '';
    document.getElementById("service").value = '';
    
    // Remettre le bouton normal
    const btn = document.getElementById('btn-add-employee');
    btn.innerHTML = '<i class="fas fa-save"></i> Enregistrer l\'employé';
    btn.onclick = enregEmploye;
    
    // Mettre à jour
    updateEmployeeSelectors();
    updateStats();
    updateEmployeesTable();
    
    afficher(`<strong>${nom}</strong> a été mis à jour`, "success");
    addToActivityLog(`Employé mis à jour: ${nom}`);
    
    saveToLocalStorage();
}

function deleteEmployee(id) {
    const emp = employes.find(e => e.id === id);
    if (!emp) return;
    
    if (confirm(`Êtes-vous sûr de vouloir supprimer ${emp.nom} ?`)) {
        employes = employes.filter(e => e.id !== id);
        
        updateEmployeeSelectors();
        updateStats();
        updateEmployeesTable();
        
        afficher(`<strong>${emp.nom}</strong> a été supprimé`, "success");
        addToActivityLog(`Employé supprimé: ${emp.nom}`);
        
        saveToLocalStorage();
    }
}

function refreshEmployees() {
    updateEmployeesTable();
    afficher("Liste des employés actualisée", "success");
}

function closeModal(modalId) {s
    document.getElementById(modalId).style.display = 'none';
}

// Fermer les modales en cliquant à l'extérieur
window.onclick = function(event) {
    const modals = document.querySelectorAll('.modal');
    modals.forEach(modal => {
        if (event.target == modal) {
            modal.style.display = 'none';
        }
    });
}

// ===== FONCTIONS DE CONVERSION UTILITAIRES =====
function formatDuration(minutes) {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h${mins > 0 ? mins.toString().padStart(2, '0') : ''}`;
}

function parseDuration(durationString) {
    if (!durationString) return 0;
    
    const match = durationString.match(/(\d+)h(\d*)/);
    if (match) {
        const hours = parseInt(match[1]);
        const minutes = match[2] ? parseInt(match[2]) : 0;
        return hours * 60 + minutes;
    }
    return 0;
}// ===== NOUVELLES FONCTIONS POUR LA SÉLECTION DES JOURS AVEC HEURES =====

// Variables pour suivre les jours sélectionnés
let selectedDays = [];
let dayHoursData = {};

function initializeDaySelection() {
    const container = document.getElementById('days-selection-grid');
    if (!container) return;
    
    container.innerHTML = '';
    
    joursSemaine.forEach((jour, index) => {
        const dayDiv = document.createElement('div');
        dayDiv.className = 'day-select-item';
        dayDiv.dataset.day = jour;
        dayDiv.dataset.index = index;
        dayDiv.innerHTML = `
            <span>${jour.charAt(0)}</span>
            <small>${joursAbreges[index]}</small>
        `;
        
        dayDiv.addEventListener('click', function() {
            toggleDaySelection(jour, index);
        });
        
        container.appendChild(dayDiv);
    });
}

function toggleDaySelection(jour, index) {
    const dayItem = document.querySelector(`.day-select-item[data-day="${jour}"]`);
    
    if (selectedDays.includes(jour)) {
        // Désélectionner le jour
        selectedDays = selectedDays.filter(d => d !== jour);
        dayItem.classList.remove('selected');
        
        // Supprimer les données d'heures pour ce jour
        delete dayHoursData[jour];
    } else {
        // Sélectionner le jour
        selectedDays.push(jour);
        dayItem.classList.add('selected');
        
        // Initialiser les données d'heures par défaut pour ce jour
        dayHoursData[jour] = {
            index: index,
            slots: [
                { start: "08:00", end: "17:00", duration: 540 } // 9 heures par défaut
            ],
            totalMinutes: 540
        };
    }
    
    updateDaySelectionUI();
}

function updateDaySelectionUI() {
    const hoursEditor = document.getElementById('hours-editor');
    const saveButton = document.getElementById('btn-save-schedule');
    const selectedDaysList = document.getElementById('selected-days-list');
    
    if (selectedDays.length > 0) {
        // Afficher l'éditeur d'heures
        hoursEditor.style.display = 'block';
        saveButton.style.display = 'block';
        
        // Mettre à jour la liste des jours sélectionnés
        selectedDaysList.innerHTML = '';
        selectedDays.forEach(jour => {
            const tag = document.createElement('div');
            tag.className = 'selected-day-tag';
            tag.innerHTML = `
                ${jour}
                <i class="fas fa-times" onclick="removeSelectedDay('${jour}')"></i>
            `;
            selectedDaysList.appendChild(tag);
        });
        
        // Générer les éditeurs d'heures pour chaque jour sélectionné
        generateDayHoursEditors();
        
        // Mettre à jour le résumé
        updateHoursSummary();
    } else {
        // Cacher l'éditeur d'heures
        hoursEditor.style.display = 'none';
        saveButton.style.display = 'none';
        selectedDaysList.innerHTML = '';
    }
}

function removeSelectedDay(jour) {
    const index = selectedDays.indexOf(jour);
    if (index !== -1) {
        selectedDays.splice(index, 1);
        
        // Mettre à jour l'interface
        const dayItem = document.querySelector(`.day-select-item[data-day="${jour}"]`);
        if (dayItem) dayItem.classList.remove('selected');
        
        // Supprimer les données d'heures
        delete dayHoursData[jour];
        
        updateDaySelectionUI();
    }
}

function generateDayHoursEditors() {
    const container = document.getElementById('day-hours-container');
    if (!container) return;
    
    container.innerHTML = '';
    
    selectedDays.forEach(jour => {
        const dayData = dayHoursData[jour] || { slots: [{ start: "08:00", end: "17:00", duration: 540 }] };
        
        const editorDiv = document.createElement('div');
        editorDiv.className = 'day-hours-editor';
        editorDiv.id = `editor-${jour}`;
        editorDiv.innerHTML = `
            <div class="day-hours-header">
                <i class="fas fa-calendar-day"></i>
                <h5>${jour}</h5>
                <span class="day-total" id="total-${jour}">${formatMinutesToHours(dayData.totalMinutes || 540)}</span>
            </div>
            <div class="time-slots-container" id="slots-${jour}">
                <!-- Les créneaux horaires seront ajoutés ici -->
            </div>
            <div style="text-align: right; margin-top: 0.5rem;">
                <button class="btn-slot-add" onclick="addTimeSlot('${jour}')">
                    <i class="fas fa-plus"></i> Ajouter un créneau
                </button>
            </div>
        `;
        
        container.appendChild(editorDiv);
        
        // Générer les créneaux horaires pour ce jour
        generateTimeSlots(jour, dayData.slots);
    });
}

function generateTimeSlots(jour, slots) {
    const container = document.getElementById(`slots-${jour}`);
    if (!container) return;
    
    container.innerHTML = '';
    
    slots.forEach((slot, slotIndex) => {
        const slotDiv = document.createElement('div');
        slotDiv.className = 'time-slot-row';
        slotDiv.innerHTML = `
            <div class="time-input-pair">
                <input type="time" 
                       id="start-${jour}-${slotIndex}" 
                       value="${slot.start || '08:00'}"
                       onchange="updateSlotTime('${jour}', ${slotIndex})">
            </div>
            <div class="time-input-pair">
                <input type="time" 
                       id="end-${jour}-${slotIndex}" 
                       value="${slot.end || '17:00'}"
                       onchange="updateSlotTime('${jour}', ${slotIndex})">
            </div>
            <div class="time-slot-actions">
                ${slotIndex > 0 ? `
                    <button class="btn-slot-remove" onclick="removeTimeSlot('${jour}', ${slotIndex})">
                        <i class="fas fa-minus"></i>
                    </button>
                ` : ''}
                <button class="btn-slot-add" onclick="addTimeSlot('${jour}')">
                    <i class="fas fa-plus"></i>
                </button>
            </div>
        `;
        container.appendChild(slotDiv);
    });
    
    // Calculer et afficher le total pour ce jour
    updateDayTotal(jour);
}

function addTimeSlot(jour) {
    if (!dayHoursData[jour]) {
        dayHoursData[jour] = { slots: [], totalMinutes: 0 };
    }
    
    dayHoursData[jour].slots.push({ start: "08:00", end: "17:00", duration: 540 });
    
    // Regénérer les créneaux
    generateTimeSlots(jour, dayHoursData[jour].slots);
    updateHoursSummary();
}

function removeTimeSlot(jour, slotIndex) {
    if (dayHoursData[jour] && dayHoursData[jour].slots.length > 1) {
        dayHoursData[jour].slots.splice(slotIndex, 1);
        generateTimeSlots(jour, dayHoursData[jour].slots);
        updateHoursSummary();
    }
}

function updateSlotTime(jour, slotIndex) {
    const startInput = document.getElementById(`start-${jour}-${slotIndex}`);
    const endInput = document.getElementById(`end-${jour}-${slotIndex}`);
    
    if (!startInput || !endInput || !dayHoursData[jour]) return;
    
    const startTime = timeStringToMinutes(startInput.value);
    const endTime = timeStringToMinutes(endInput.value);
    
    let duration;
    if (endTime > startTime) {
        duration = endTime - startTime;
    } else {
        // Travailler jusqu'au lendemain
        duration = (24 * 60 - startTime) + endTime;
    }
    
    // Mettre à jour les données
    dayHoursData[jour].slots[slotIndex] = {
        start: startInput.value,
        end: endInput.value,
        duration: duration
    };
    
    // Mettre à jour le total du jour
    updateDayTotal(jour);
    updateHoursSummary();
}

function updateDayTotal(jour) {
    if (!dayHoursData[jour]) return;
    
    let totalMinutes = 0;
    dayHoursData[jour].slots.forEach(slot => {
        totalMinutes += slot.duration || 0;
    });
    
    dayHoursData[jour].totalMinutes = totalMinutes;
    
    const totalDisplay = document.getElementById(`total-${jour}`);
    if (totalDisplay) {
        totalDisplay.textContent = formatMinutesToHours(totalMinutes);
    }
}

function applyDefaultHours() {
    const defaultStart = document.getElementById('default-start-time').value;
    const defaultEnd = document.getElementById('default-end-time').value;
    
    if (!defaultStart || !defaultEnd) return;
    
    const startTime = timeStringToMinutes(defaultStart);
    const endTime = timeStringToMinutes(defaultEnd);
    
    let duration;
    if (endTime > startTime) {
        duration = endTime - startTime;
    } else {
        duration = (24 * 60 - startTime) + endTime;
    }
    
    // Appliquer à tous les jours sélectionnés
    selectedDays.forEach(jour => {
        if (dayHoursData[jour]) {
            dayHoursData[jour].slots = [{
                start: defaultStart,
                end: defaultEnd,
                duration: duration
            }];
            
            // Regénérer l'éditeur pour ce jour
            generateTimeSlots(jour, dayHoursData[jour].slots);
        }
    });
    
    updateHoursSummary();
    afficher("Heures par défaut appliquées à tous les jours sélectionnés", "success");
}

function updateHoursSummary() {
    let totalMinutes = 0;
    let totalDays = selectedDays.length;
    
    selectedDays.forEach(jour => {
        if (dayHoursData[jour] && dayHoursData[jour].totalMinutes) {
            totalMinutes += dayHoursData[jour].totalMinutes;
        }
    });
    
    const totalHours = Math.floor(totalMinutes / 60);
    const totalMins = totalMinutes % 60;
    const avgMinutes = totalDays > 0 ? Math.floor(totalMinutes / totalDays) : 0;
    const avgHours = Math.floor(avgMinutes / 60);
    const avgMins = avgMinutes % 60;
    
    // Mettre à jour l'affichage
    document.getElementById('selected-days-count').textContent = totalDays;
    document.getElementById('total-hours-display').textContent = `${totalHours}h ${totalMins.toString().padStart(2, '0')}min`;
    document.getElementById('hours-per-day').textContent = totalDays > 0 ? `${avgHours}h ${avgMins.toString().padStart(2, '0')}min` : "0h 00min";
}

function formatMinutesToHours(minutes) {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (mins > 0) {
        return `${hours}h${mins.toString().padStart(2, '0')}`;
    }
    return `${hours}h`;
}

function saveDetailedSchedule() {
    const nom = document.getElementById("nomHoraire").value;
    if (!nom) {
        afficher("Veuillez sélectionner un employé", "error");
        return;
    }
    
    if (selectedDays.length === 0) {
        afficher("Veuillez sélectionner au moins un jour de travail", "error");
        return;
    }
    
    const employe = employes.find(e => e.nom === nom);
    if (!employe) {
        afficher("Employé introuvable", "error");
        return;
    }
    
    // Préparer l'horaire détaillé
    const horaireDetaille = [];
    let totalMinutes = 0;
    
    // Initialiser tous les jours à null
    for (let i = 0; i < 7; i++) {
        horaireDetaille[i] = null;
    }
    
    // Remplir les jours sélectionnés
    selectedDays.forEach(jour => {
        const dayIndex = joursSemaine.indexOf(jour);
        if (dayIndex !== -1 && dayHoursData[jour]) {
            const dayData = dayHoursData[jour];
            
            horaireDetaille[dayIndex] = {
                jour: jour,
                start: dayData.slots[0].start,
                end: dayData.slots[0].end,
                slots: dayData.slots,
                duration: dayData.totalMinutes,
                totalMinutes: dayData.totalMinutes
            };
            
            totalMinutes += dayData.totalMinutes;
        }
    });
    
    // Mettre à jour l'employé
    employe.horaire = selectedDays;
    employe.horaireDetaille = horaireDetaille;
    employe.totalHeuresHebdo = formatMinutesToHours(totalMinutes);
    
    // Réinitialiser le formulaire (mais garder l'employé sélectionné)
    selectedDays = [];
    dayHoursData = {};
    document.querySelectorAll('.day-select-item').forEach(item => {
        item.classList.remove('selected');
    });
    document.getElementById('hours-editor').style.display = 'none';
    document.getElementById('btn-save-schedule').style.display = 'none';
    document.getElementById('default-start-time').value = '08:00';
    document.getElementById('default-end-time').value = '17:00';
    updateHoursSummary();
    
    // Mettre à jour l'interface
    updateStats();
    updateEmployeesTable();
    
    // Afficher le résultat
    afficher(`<strong>Horaire défini pour ${nom}</strong><br>
             <br><strong>Jours:</strong> ${employe.horaire.join(', ')}
             <br><strong>Total hebdomadaire:</strong> ${employe.totalHeuresHebdo}
             <br><br>Les heures détaillées sont maintenant visibles dans la liste des employés.`, "success");
    
    addToActivityLog(`Horaire détaillé défini pour ${nom}: ${employe.horaire.length} jour(s), ${employe.totalHeuresHebdo}/semaine`);
    
    saveToLocalStorage();
}

function resetScheduleForm() {
    // Sauvegarder la valeur actuelle du select
    const currentEmployee = document.getElementById("nomHoraire").value;
    
    // Réinitialiser les sélections
    selectedDays = [];
    dayHoursData = {};
    
    // Réinitialiser l'interface
    document.querySelectorAll('.day-select-item').forEach(item => {
        item.classList.remove('selected');
    });
    
    document.getElementById('hours-editor').style.display = 'none';
    document.getElementById('btn-save-schedule').style.display = 'none';
    
    // NE PAS réinitialiser la sélection de l'employé ici
    // document.getElementById('nomHoraire').value = '';
    
    document.getElementById('default-start-time').value = '08:00';
    document.getElementById('default-end-time').value = '17:00';
    
    updateHoursSummary();
}

// Modifier la fonction loadEmployeeSchedule pour utiliser le nouveau système
function loadEmployeeSchedule() {
    const nom = document.getElementById("nomHoraire").value;
    if (!nom) {
        resetScheduleForm();
        return;
    }
    
    const employe = employes.find(e => e.nom === nom);
    if (!employe) {
        resetScheduleForm();
        return;
    }
    
    // IMPORTANT: S'assurer que la valeur du select est bien définie
    document.getElementById("nomHoraire").value = nom;
    
    // Réinitialiser le formulaire
    resetScheduleForm();
    
    // Charger les jours de l'employé
    if (employe.horaire && employe.horaire.length > 0) {
        employe.horaire.forEach(jour => {
            const dayItem = document.querySelector(`.day-select-item[data-day="${jour}"]`);
            if (dayItem) {
                // Simuler un clic sur le jour
                const index = joursSemaine.indexOf(jour);
                toggleDaySelection(jour, index);
            }
        });
        
        // Charger les heures détaillées si existantes
        if (employe.horaireDetaille) {
            employe.horaire.forEach(jour => {
                const dayIndex = joursSemaine.indexOf(jour);
                if (dayIndex !== -1 && employe.horaireDetaille[dayIndex]) {
                    const daySchedule = employe.horaireDetaille[dayIndex];
                    dayHoursData[jour] = {
                        index: dayIndex,
                        slots: daySchedule.slots || [{ 
                            start: daySchedule.start, 
                            end: daySchedule.end, 
                            duration: daySchedule.duration 
                        }],
                        totalMinutes: daySchedule.totalMinutes || daySchedule.duration
                    };
                }
            });
            
            // Regénérer les éditeurs avec les données chargées
            generateDayHoursEditors();
            updateHoursSummary();
        }
    }
}

// Initialiser la sélection des jours au chargement
document.addEventListener('DOMContentLoaded', function() {
    // ... votre code existant ...
    
    // Initialiser la nouvelle interface de sélection
    initializeDaySelection();
});