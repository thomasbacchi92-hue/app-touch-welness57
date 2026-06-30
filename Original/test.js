
    const localStructId = localStorage.getItem("tw_structure_id");
    if(!localStructId) window.location.href="login.html";

    const fbConfig = {
        apiKey: "AIzaSyCrDuK7SWHdbzrJR-pNpxmRwGnZgV2Dd2Y",
        authDomain: "touch-welness-massage.firebaseapp.com",
        databaseURL: "https://touch-welness-massage-default-rtdb.europe-west1.firebasedatabase.app",
        projectId: "touch-welness-massage",
        storageBucket: "touch-welness-massage.firebasestorage.app"
    };
    if (!firebase.apps.length) firebase.initializeApp(fbConfig);

    window.allUsersData = {};
    window.currentManagerId = null;
    window.isManagerUnlocked = false;

    function showToast(msg, isError = false) {
        const t = document.getElementById("toastBlue");
        document.getElementById("toastMsg").innerText = msg;
        if(isError) {
            t.classList.add("error");
            document.getElementById("toastIcon").innerText = "error";
        } else {
            t.classList.remove("error");
            document.getElementById("toastIcon").innerText = "info";
        }
        t.classList.add("show");
        setTimeout(() => { t.classList.remove("show"); }, 3000);
    }

    function switchMainTab(tabId) {
        document.querySelectorAll('.main-tab-btn').forEach(b => b.classList.remove('active', 'active-gold'));
        document.querySelectorAll('.tab-view').forEach(v => v.classList.remove('active'));
        
        const btn = document.getElementById('tabBtn-' + tabId);
        const view = document.getElementById('view-' + tabId);
        
        if(btn) btn.classList.add(tabId === 'manager' && window.isManagerUnlocked ? 'active-gold' : 'active');
        if(view) view.classList.add('active');
    }

    function openManagerArea() {
        switchMainTab('manager');
    }

    function switchSubTab(subId) {
        document.querySelectorAll('.sub-tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.sub-view').forEach(v => v.classList.remove('active'));
        
        document.getElementById('subTabBtn-' + subId).classList.add('active');
        document.getElementById('subView-' + subId).classList.add('active');
    }

    window.verifyDirectPassword = function() {
        const pwd = document.getElementById('directAuthPwd').value;
        const managerId = document.getElementById('managerSelect') ? document.getElementById('managerSelect').value : null;
        if(pwd === '') { showToast('Inserisci la password!', true); return; }
        if(!managerId) { showToast('Seleziona un responsabile dal menu a tendina!', true); return; }
        
        const sid = window.twStructId || localStorage.getItem("tw_structure_id");
        let matchedManagerId = null;
        let matchedManager = null;
        
        const u = window.allUsersData[managerId];
        if(u) {
            const isGhost = (u.attivo === false || u.attiva === false || u.eliminato === true || u.deleted === true || u.attivo === "false" || u.attiva === "false" || u.eliminato === "true" || u.deleted === "true");
            if(String(u.structureId) === String(sid) && !isGhost && (u.isManager === true || u.role === 'admin')) {
                if(u.pass === pwd || u.password === pwd) {
                    matchedManagerId = managerId;
                    matchedManager = u;
                }
            }
        }

        if(matchedManager) {
            window.currentManagerId = matchedManagerId; 
            window.isManagerUnlocked = true;
            
            const tabIcon = document.getElementById('managerTabIcon');
            if(tabIcon) { tabIcon.innerText = "admin_panel_settings"; tabIcon.style.color = "var(--gold)"; }
            
            const btn = document.getElementById('tabBtn-manager');
            if(btn) { btn.classList.remove('active'); btn.classList.add('active-gold'); }
            
            document.getElementById('manager-locked-msg').style.display = 'none';
            document.getElementById('manager-unlocked-content').style.display = 'block';
            document.getElementById('directAuthPwd').value = '';
            
            showToast("Area Responsabile Sbloccata!");
        } else {
            showToast("Password Errata o Utente Non Autorizzato!", true);
        }
    };

    

    

    // Aggiunte le due leve per Fattura e Codice Cliente
    const campiAgenda = { 
        "camera": { title: "Camera / Alloggio", desc: "Mostra il campo per la camera" }, 
        "telefono": { title: "Telefono Cliente", desc: "Campo per contatto telefonico" }, 
        "nascita": { title: "Data di Nascita", desc: "Acquisisci compleanno cliente" }, 
        "operatore": { title: "Scelta Operatore", desc: "Menu a tendina dello staff" }, 
        "note": { title: "Note Generali", desc: "Box per note libere testuali" }, 
        "patologie": { title: "Patologie Mediche", desc: "Tasto e Modulo per Privacy" }, 
        "eseguito": { title: "Tasto 'Eseguito'", desc: "Spunta esecuzione trattamento" }, 
        "privacy": { title: "Contratto e Privacy", desc: "Box per firma e invio Tablet" }, 
        "whatsapp": { title: "Tasto WhatsApp", desc: "Invio promemoria automatico" },
        "fattura": { title: "Numero Fattura", desc: "Campo opzionale per numero fattura" },
        "codcliente": { title: "Codice Cliente", desc: "Campo opzionale ID anagrafica Cliente" }
    };
    
    let currentUISettings = {};
    
    function renderUISwitches() {
        const container = document.getElementById('agendaUiSwitchesContainer'); container.innerHTML = "";
        for (const [key, info] of Object.entries(campiAgenda)) {
            const isChecked = currentUISettings[key] !== false ? "checked" : "";
            container.insertAdjacentHTML('beforeend', `<div class="switch-row-compact"><div class="lbl-col"><b style="color:var(--text-main); font-size:14px;">${info.title}</b><span style="color:var(--text-muted); font-size:12px;">${info.desc}</span></div><label class="switch"><input type="checkbox" id="ui_toggle_${key}" ${isChecked}><span class="slider"></span></label></div>`);
        }
    }
    
    window.saveUISettings = function() {
        let newUISettings = {}; for (const key of Object.keys(campiAgenda)) { const el = document.getElementById(`ui_toggle_${key}`); if(el) { newUISettings[key] = el.checked; } }
        const maxDiscount = parseFloat(document.getElementById('ui_max_discount').value) || 0;
        const dbRefLocal = firebase.database().ref('MASTER_ADMIN_DB/structures_data/' + localStructId + '/settings');
        dbRefLocal.child('agenda_ui').set(newUISettings); dbRefLocal.child('max_discount_euro').set(maxDiscount).then(() => { showToast("Impostazioni Agenda Salvate!"); });
    };

    let cassaTempIncasso = 0; let cassaTempSospeso = 0;
    
    window.calcChiusura = function() {
        let dInput = document.getElementById('chiusuraDate');
        if(!dInput.value) {
            const td = new Date();
            dInput.value = `${td.getFullYear()}-${String(td.getMonth()+1).padStart(2,'0')}-${String(td.getDate()).padStart(2,'0')}`;
        }
        const d = dInput.value;
        
        firebase.database().ref(`MASTER_ADMIN_DB/structures_data/${localStructId}`).once('value').then(snap => {
            const data = snap.val() || {};
            const dayApps = data.app ? (Array.isArray(data.app[d]) ? data.app[d] : Object.values(data.app[d]||{})) : [];
            cassaTempIncasso = 0; cassaTempSospeso = 0;
            
            dayApps.forEach(a => {
                if(!a) return;
                let p = parseFloat(a.price) || parseFloat(a.prezzo) || 0;
                if(p === 0 && a.serv && data.servizi) {
                    const servList = Array.isArray(data.servizi) ? data.servizi : Object.values(data.servizi);
                    const srv = servList.find(s => a.serv.includes(s.nome));
                    if(srv && srv.prezzo) p = parseFloat(srv.prezzo);
                }
                if(a.pagato === true) cassaTempIncasso += p; else cassaTempSospeso += p;
            });
            
            document.getElementById('cc_incassato').innerText = cassaTempIncasso.toFixed(2) + " €";
            document.getElementById('cc_sospeso').innerText = cassaTempSospeso.toFixed(2) + " €";
            
            const isClosed = data.chiusure && data.chiusure[d] && data.chiusure[d].closed;
            const btn = document.getElementById('btnToggleChiusura');
            const statusDiv = document.getElementById('cc_status');
            
            if(isClosed) {
                statusDiv.innerHTML = `<span style="color:var(--red); font-weight:bold;"><i class="material-icons-round" style="vertical-align:middle; font-size:18px;">lock</i> GIORNATA CONGELATA</span> da ${data.chiusure[d].by}`;
                btn.innerHTML = `<i class="material-icons-round">lock_open</i> SBLOCCA GIORNATA`;
                btn.className = "btn-action btn-outline";
                btn.style.color = "var(--red)"; btn.style.borderColor = "var(--red)"; btn.style.background = "transparent";
                btn.onclick = () => toggleChiusura(d, false);
            } else {
                statusDiv.innerHTML = `<span style="color:var(--green); font-weight:bold;"><i class="material-icons-round" style="vertical-align:middle; font-size:18px;">lock_open</i> GIORNATA APERTA E MODIFICABILE</span>`;
                btn.innerHTML = `<i class="material-icons-round">lock</i> ESEGUI CHIUSURA (CONGELA)`;
                btn.className = "btn-action";
                btn.style.background = "var(--red)"; btn.style.color = "white"; btn.style.borderColor = "transparent";
                btn.onclick = () => toggleChiusura(d, true);
            }
        });
    };

    window.toggleChiusura = function(dateStr, toClose) {
        const manager = window.allUsersData[window.currentManagerId];
        if(!manager) return showToast("Errore di identificazione. Sblocca prima l'Area Responsabile.", true);
        if(!toClose) {
            if(!manager.permissions || !manager.permissions.auth_annulla_cassa) {
                return showToast("Accesso Negato: Non hai l'autorizzazione dell'Admin per annullare una chiusura cassa.", true);
            }
        }
        const managerFullName = manager.name + " " + (manager.surname || "");
        const updateData = toClose ? { closed: true, by: managerFullName, timestamp: Date.now(), totale_incassato: cassaTempIncasso, totale_sospeso: cassaTempSospeso } : null;
        firebase.database().ref(`MASTER_ADMIN_DB/structures_data/${localStructId}/chiusure/${dateStr}`).set(updateData).then(() => {
            showToast(toClose ? "Cassa Chiusa e Giornata Congelata!" : "Giornata Sbloccata in Emergenza!");
            const action = toClose ? "CHIUSURA CASSA" : "SBLOCCO CASSA";
            const dForm = dateStr.split('-').reverse().join('/');
            const details = toClose ? `Eseguita Chiusura per il ${dForm}. Incassato: ${cassaTempIncasso.toFixed(2)} € | Sospesi: ${cassaTempSospeso.toFixed(2)} €` : `Sblocco di emergenza per il giorno ${dForm}`;
            firebase.database().ref(`MASTER_ADMIN_DB/structures_data/${localStructId}/audit_logs`).push({ date: new Date().toLocaleString('it-IT'), timestamp: Date.now(), action: action, details: details, operator: managerFullName });
            calcChiusura(); 
        });
    };

    let adminTurniOffset = 0;
    let adminTurniDate = new Date();

    window.initTurniView = function() {
        const opSelect = document.getElementById('turniOpSelect');
        opSelect.innerHTML = '<option value="">-- Seleziona Staff --</option>';
        Object.values(window.allUsersData).forEach(u => {
            const isGhost = (u.attivo === false || u.attiva === false || u.eliminato === true || u.deleted === true || u.attivo === "false" || u.attiva === "false" || u.eliminato === "true" || u.deleted === "true");
            if(String(u.structureId) === String(localStructId) && !isGhost) {
                opSelect.innerHTML += `<option value="${u.nick}">${u.name} ${u.surname||''} (${u.nick})</option>`;
            }
        });
        adminTurniDate = new Date();
        adminTurniOffset = 0;
        renderTurniGrid();
    };

    window.changeTurniWeek = function(offset) {
        adminTurniOffset += offset;
        adminTurniDate.setDate(adminTurniDate.getDate() + (offset * 7));
        renderTurniGrid();
    };

    window.sysJumpToMonthTurniAdmin = function() {
        const m = parseInt(document.getElementById('turniAdminMonth').value);
        const y = parseInt(document.getElementById('turniAdminYear').value);
        adminTurniDate = new Date(y, m, 1);
        adminTurniOffset = 0;
        renderTurniGrid();
    };

    window.toggleShiftTimes = function(dayId) {
        const typeSelect = document.getElementById(`shiftType_${dayId}`).value;
        const timeBox = document.getElementById(`shiftTimes_${dayId}`);
        if(typeSelect === 'lavoro') { timeBox.style.display = 'grid'; } else { timeBox.style.display = 'none'; }
    };

    window.renderTurniGrid = function() {
        const opNick = document.getElementById('turniOpSelect').value;
        const grid = document.getElementById('turniGridContainer');
        
        const dayOfWeek = adminTurniDate.getDay(); 
        const diffToMonday = adminTurniDate.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1);
        const startOfWeek = new Date(adminTurniDate);
        startOfWeek.setDate(diffToMonday);
        
        const endOfWeek = new Date(startOfWeek);
        endOfWeek.setDate(startOfWeek.getDate() + 6);
        
        document.getElementById('turniAdminMonth').value = startOfWeek.getMonth();
        document.getElementById('turniAdminYear').value = startOfWeek.getFullYear();
        document.getElementById('adminWeekLabel').innerText = `Dal ${startOfWeek.toLocaleDateString('it-IT')} al ${endOfWeek.toLocaleDateString('it-IT')}`;

        if(!opNick) {
            grid.innerHTML = "<div style='grid-column: 1 / -1; text-align:center; padding:50px; color:var(--text-muted); font-size:16px;'>Seleziona un operatore dalla tendina in alto per gestire i suoi turni.</div>";
            return;
        }

        grid.innerHTML = "<div style='grid-column: 1 / -1; text-align:center; padding:50px; color:var(--accent); font-size:16px;'>Recupero dati dal server in corso...</div>";

        firebase.database().ref('MASTER_ADMIN_DB/structures_data/' + localStructId + '/turni').once('value').then(snap => {
            const allTurni = snap.val() || {};
            let html = "";
            
            for(let i=0; i<7; i++) {
                const currentDay = new Date(startOfWeek);
                currentDay.setDate(startOfWeek.getDate() + i);
                
                const dateStr = `${currentDay.getFullYear()}-${String(currentDay.getMonth()+1).padStart(2,'0')}-${String(currentDay.getDate()).padStart(2,'0')}`;
                const dayName = currentDay.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'short' });
                
                let myShift = null;
                if(allTurni[dateStr] && allTurni[dateStr][opNick]) { myShift = allTurni[dateStr][opNick]; }
                
                const type = myShift ? myShift.type : "libero";
                const s1 = myShift && myShift.start ? myShift.start : "09:00";
                const e1 = myShift && myShift.end ? myShift.end : "13:00";
                const s2 = myShift && myShift.start2 ? myShift.start2 : "";
                const e2 = myShift && myShift.end2 ? myShift.end2 : "";

                const displayTimes = type === 'lavoro' ? 'grid' : 'none';
                let borderColor = "var(--border-line)";
                if(type === 'lavoro') borderColor = "var(--accent)";
                if(type === 'malattia') borderColor = "var(--red)";
                if(type === 'ferie') borderColor = "var(--green)";

                html += `
                <div class="shift-card" id="card_${dateStr}" style="border-left-color:${borderColor};">
                    <div class="shift-card-header">
                        <div class="shift-card-title">${dayName}</div>
                        <select id="shiftType_${dateStr}" class="form-input" style="width:auto; min-width:140px; margin:0; padding:8px; font-weight:bold;" onchange="toggleShiftTimes('${dateStr}')">
                            <option value="libero" ${type==='libero'?'selected':''}>Riposo / Libero</option>
                            <option value="lavoro" ${type==='lavoro'?'selected':''}>In Turno SPA</option>
                            <option value="malattia" ${type==='malattia'?'selected':''}>Malattia</option>
                            <option value="ferie" ${type==='ferie'?'selected':''}>Ferie / Permesso</option>
                        </select>
                    </div>
                    
                    <div id="shiftTimes_${dateStr}" class="shift-time-group" style="display:${displayTimes};">
                        <div>
                            <div style="font-size:10px; color:var(--text-muted); font-weight:bold; margin-bottom:3px; text-transform:uppercase;">Turno 1</div>
                            <div class="time-input-wrap">Inizio <input type="time" id="s1_${dateStr}" value="${s1}"></div>
                            <div class="time-input-wrap" style="margin-top:5px;">Fine <input type="time" id="e1_${dateStr}" value="${e1}"></div>
                        </div>
                        <div>
                            <div style="font-size:10px; color:var(--text-muted); font-weight:bold; margin-bottom:3px; text-transform:uppercase;">Turno 2 (Spezzato)</div>
                            <div class="time-input-wrap">Inizio <input type="time" id="s2_${dateStr}" value="${s2}"></div>
                            <div class="time-input-wrap" style="margin-top:5px;">Fine <input type="time" id="e2_${dateStr}" value="${e2}"></div>
                        </div>
                    </div>
                </div>`;
            }
            grid.innerHTML = html;
        });
    };

    window.saveTurniWeek = function() {
        const opNick = document.getElementById('turniOpSelect').value;
        if(!opNick) return showToast("Seleziona prima l'operatore!", true);
        
        const manager = window.allUsersData[window.currentManagerId];
        if(!manager || !manager.permissions || manager.permissions.auth_turni !== true) {
            return showToast("Accesso Negato: Non sei autorizzato a modificare i turni.", true);
        }

        const dayOfWeek = adminTurniDate.getDay(); 
        const diffToMonday = adminTurniDate.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1);
        const startOfWeek = new Date(adminTurniDate); startOfWeek.setDate(diffToMonday);

        const dbTurniRef = firebase.database().ref('MASTER_ADMIN_DB/structures_data/' + localStructId + '/turni');
        let updatePromises = [];

        for(let i=0; i<7; i++) {
            const currentDay = new Date(startOfWeek); currentDay.setDate(startOfWeek.getDate() + i);
            const dateStr = `${currentDay.getFullYear()}-${String(currentDay.getMonth()+1).padStart(2,'0')}-${String(currentDay.getDate()).padStart(2,'0')}`;
            
            const typeEl = document.getElementById(`shiftType_${dateStr}`);
            if(!typeEl) continue; 
            
            const type = typeEl.value;
            const refDayUser = dbTurniRef.child(dateStr).child(opNick);

            if(type === 'libero') {
                updatePromises.push(refDayUser.remove());
            } else if (type === 'lavoro') {
                const s1 = document.getElementById(`s1_${dateStr}`).value; const e1 = document.getElementById(`e1_${dateStr}`).value;
                const s2 = document.getElementById(`s2_${dateStr}`).value; const e2 = document.getElementById(`e2_${dateStr}`).value;
                updatePromises.push(refDayUser.set({ type: 'lavoro', start: s1, end: e1, start2: s2, end2: e2 }));
            } else {
                updatePromises.push(refDayUser.set({ type: type }));
            }
        }

        Promise.all(updatePromises).then(() => {
            showToast("Planning settimanale salvato!");
            const managerFullName = manager.name + " " + (manager.surname || "");
            const weekLabel = document.getElementById('adminWeekLabel').innerText;
            firebase.database().ref('MASTER_ADMIN_DB/structures_data/' + localStructId + '/audit_logs').push({ date: new Date().toLocaleString('it-IT'), timestamp: Date.now(), action: 'MODIFICA TURNI', details: `Aggiornato planning settimanale di [${opNick}] - ${weekLabel}`, operator: managerFullName });
            renderTurniGrid(); 
        });
    };

    let rawAuditLogs = []; let filteredLogs = []; let currentLogPage = 1; const LOGS_PER_PAGE = 100;

    window.initAuditLog = function() {
        document.getElementById('auditLogTableBody').innerHTML = "<tr><td colspan='4' style='text-align:center; padding:40px; color:var(--text-muted); font-size:16px;'>Connessione al registro in corso...</td></tr>";
        firebase.database().ref('MASTER_ADMIN_DB/structures_data/' + localStructId + '/audit_logs').once('value').then(snap => {
            const logs = snap.val() || {};
            rawAuditLogs = Object.values(logs).sort((a,b) => b.timestamp - a.timestamp);
            const td = new Date();
            document.getElementById('logMonth').value = String(td.getMonth() + 1).padStart(2, '0');
            document.getElementById('logYear').value = String(td.getFullYear());
            clearDateRange(); applyLogFilters();
        });
    };

    window.clearMonthYear = function() { document.getElementById('logMonth').value = ""; document.getElementById('logYear').value = ""; }
    window.clearDateRange = function() { document.getElementById('logDateFrom').value = ""; document.getElementById('logDateTo').value = ""; }

    window.applyLogFilters = function() {
        const query = document.getElementById('logSearch').value.toLowerCase().trim();
        const dateFrom = document.getElementById('logDateFrom').value; const dateTo = document.getElementById('logDateTo').value;
        const month = document.getElementById('logMonth').value; const year = document.getElementById('logYear').value;
        let tsFrom = 0; let tsTo = Infinity;
        if(dateFrom) { const df = new Date(dateFrom); df.setHours(0,0,0,0); tsFrom = df.getTime(); }
        if(dateTo) { const dt = new Date(dateTo); dt.setHours(23,59,59,999); tsTo = dt.getTime(); }

        filteredLogs = rawAuditLogs.filter(l => {
            if(query) { const str = `${l.operator} ${l.action} ${l.details}`.toLowerCase(); if(!str.includes(query)) return false; }
            if(dateFrom || dateTo) { if(l.timestamp < tsFrom || l.timestamp > tsTo) return false; } 
            else { if(!l.date) return false; const parts = l.date.split(',')[0].trim().split('/'); if(parts.length === 3) { if(month && parts[1] !== month) return false; if(year && parts[2] !== year) return false; } }
            return true;
        });
        currentLogPage = 1; renderLogPage();
    };

    window.renderLogPage = function() {
        const tbody = document.getElementById('auditLogTableBody'); const topCtrl = document.getElementById('paginationTop'); const botCtrl = document.getElementById('paginationBottom');
        if(filteredLogs.length === 0) { tbody.innerHTML = "<tr><td colspan='4' style='text-align:center; padding:40px; color:var(--text-muted); font-size:16px;'>Nessun record trovato.</td></tr>"; topCtrl.innerHTML = ""; botCtrl.innerHTML = ""; return; }
        const totalPages = Math.ceil(filteredLogs.length / LOGS_PER_PAGE); if(currentLogPage > totalPages) currentLogPage = totalPages;
        const startIdx = (currentLogPage - 1) * LOGS_PER_PAGE; const endIdx = startIdx + LOGS_PER_PAGE; const pageData = filteredLogs.slice(startIdx, endIdx);
        let html = "";
        pageData.forEach(l => {
            let color = "var(--text-main)";
            if(l.action.includes("CANCELLAZ") || l.action.includes("RIFIUT")) color = "var(--red)";
            if(l.action.includes("SPOSTA") || l.action.includes("SCONTO") || l.action.includes("TURNI")) color = "var(--gold)";
            if(l.action.includes("CHIUSURA")) color = "var(--green)";
            html += `<tr style="border-bottom: 1px solid var(--border-line); transition: 0.2s;">
                <td style="padding: 15px; white-space: nowrap; color:var(--text-muted);">${l.date}</td>
                <td style="padding: 15px; font-weight:bold; color:var(--accent);">${l.operator}</td>
                <td style="padding: 15px; font-weight:900; color:${color};">${l.action}</td>
                <td style="padding: 15px; color:var(--text-main); line-height:1.4;">${l.details}</td>
            </tr>`;
        });
        tbody.innerHTML = html;
        const paginationHtml = generatePaginationHTML(totalPages); topCtrl.innerHTML = paginationHtml; botCtrl.innerHTML = paginationHtml;
    };

    function generatePaginationHTML(totalPages) {
        if(totalPages <= 1) return `<span style="font-size:13px; color:var(--text-muted); font-weight:bold;">Totale risultati: ${filteredLogs.length}</span>`;
        let html = `<span style="font-size:13px; color:var(--text-muted); font-weight:bold;">Pagina ${currentLogPage} di ${totalPages} (Totale: ${filteredLogs.length})</span><div style="display:flex; gap:5px;">`;
        html += `<button class="page-btn" ${currentLogPage === 1 ? 'disabled' : ''} onclick="changeLogPage(${currentLogPage - 1})"><i class="material-icons-round" style="font-size:16px">chevron_left</i></button>`;
        for(let i=1; i<=totalPages; i++) {
            if(i === 1 || i === totalPages || (i >= currentLogPage - 2 && i <= currentLogPage + 2)) { html += `<button class="page-btn ${i === currentLogPage ? 'active' : ''}" onclick="changeLogPage(${i})">${i}</button>`; } 
            else if(i === currentLogPage - 3 || i === currentLogPage + 3) { html += `<span style="color:var(--text-muted); padding:8px;">...</span>`; }
        }
        html += `<button class="page-btn" ${currentLogPage === totalPages ? 'disabled' : ''} onclick="changeLogPage(${currentLogPage + 1})"><i class="material-icons-round" style="font-size:16px">chevron_right</i></button></div>`; return html;
    }

    window.changeLogPage = function(pageNumber) { currentLogPage = pageNumber; renderLogPage(); }
    
    window.exportLogToExcel = function() {\n  if(filteredLogs.length === 0) return showToast("Nessun dato da esportare!", true);\n  let csvContent = "\uFEFFDATA E ORA;OPERATORE;AZIONE;DETTAGLI\n";\n  filteredLogs.forEach(l => { csvContent += (l.date||"").replace(/;/g,",") + ";" + (l.operator||"").replace(/;/g,",") + ";" + (l.action||"").replace(/;/g,",") + ";" + (l.details||"").replace(/[\r\n]+/gm, " ").replace(/;/g,",") + "\n"; });\n  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' }); const link = document.createElement("a"); const url = URL.createObjectURL(blob);\n  const td = new Date(); const strDate = td.getFullYear() + String(td.getMonth()+1).padStart(2,'0') + String(td.getDate()).padStart(2,'0');\n  link.setAttribute("href", url); link.setAttribute("download", "AuditLog_SPA_" + strDate + ".csv");\n  link.style.visibility = 'hidden'; document.body.appendChild(link); link.click(); document.body.removeChild(link); showToast("Download Excel avviato!");\n};

    function setTheme(theme) { 
        localStorage.setItem('tw_theme', theme); 
        if(theme === 'light') { document.documentElement.classList.add('light-theme'); } else { document.documentElement.classList.remove('light-theme'); }
        showToast("Tema aggiornato!"); 
    }

    function toggleWA() { 
        firebase.database().ref('MASTER_ADMIN_DB/structures_data/' + localStructId + '/settings').update({ waEnabled: document.getElementById('waToggle').checked }); 
    }

    function logout() {
        localStorage.removeItem("tw_structure_id");
        localStorage.removeItem("tw_user");
        window.location.href = "login.html";
    }

    document.addEventListener("DOMContentLoaded", () => {
        const sid = localStorage.getItem("tw_structure_id") || "Sconosciuta"; const usr = localStorage.getItem("tw_user") || "Admin / Reception";
        document.getElementById("info-struct-id").innerText = sid; document.getElementById("info-user").innerText = usr;
        
        if(sid !== "Sconosciuta") {
            firebase.database().ref('MASTER_ADMIN_DB/users').on('value', snap => {
                const users = snap.val() || {}; window.allUsersData = users; let managerHtml = ""; let staffHtml = ""; let managerOptions = "";
                
                Object.keys(users).forEach(uid => {
                    const u = users[uid];
                    const isGhost = (u.attivo === false || u.attiva === false || u.eliminato === true || u.deleted === true || u.attivo === "false" || u.attiva === "false" || u.eliminato === "true" || u.deleted === "true");
                    if(String(u.structureId) === String(sid) && !isGhost) {
                        const isManager = u.isManager === true || u.role === 'admin'; const fullName = `${u.name || ''} ${u.surname || ''}`.trim() || 'Senza Nome'; const initial = fullName.charAt(0).toUpperCase();
                        
                        const rowHtml = `<div class="staff-row ${isManager ? 'manager-row' : ''}" onclick="openPersonalStats('${uid}', '${fullName.replace(/'/g, "\'")}')"><div style="display:flex; align-items:center; gap:15px;"><div style="width:40px; height:40px; border-radius:50%; background:${isManager ? 'var(--gold)' : 'rgba(56,189,248,0.1)'}; color:${isManager ? '#000' : 'var(--accent)'}; display:flex; align-items:center; justify-content:center; font-size:20px; font-weight:bold;">${initial}</div><div><div style="font-weight:900; color:var(--text-main); font-size:16px;">${fullName}</div><div style="font-size:12px; color:${isManager ? 'var(--gold)' : 'var(--text-muted)'}; margin-top:3px;"><i class="material-icons-round" style="font-size:12px; vertical-align:middle;">account_circle</i> ${u.nick}</div></div></div><i class="material-icons-round" style="color:var(--text-muted);">badge</i></div>`;
                        if(isManager) { managerHtml += rowHtml; managerOptions += '<option value="' + uid + '">' + fullName + ' (' + u.nick + ')</option>'; } else { staffHtml += rowHtml; }
                    }
                });
                document.getElementById('managerList').innerHTML = managerHtml || "<div style='padding:15px; text-align:center; color:var(--text-muted); font-size:13px;'>Nessun responsabile.</div>";
                document.getElementById('staffList').innerHTML = staffHtml || "<div style='padding:15px; text-align:center; color:var(--text-muted); font-size:13px;'>Nessun operatore.</div>";
                if(document.getElementById('managerSelect')) { document.getElementById('managerSelect').innerHTML = managerOptions || "<option value=''>Nessun responsabile</option>"; document.getElementById('managerSelect').selectedIndex = 0; }
            });
            
            firebase.database().ref('MASTER_ADMIN_DB/structures_data/' + sid + '/settings').once('value').then(snap => {
                const sett = snap.val() || {}; currentUISettings = sett.agenda_ui || {}; 
                document.getElementById('waToggle').checked = sett.waEnabled !== false;
                document.getElementById('ui_max_discount').value = sett.max_discount_euro || 0; renderUISwitches();
            });
        }
    });
