/* agenda/Mobile_Panoramica.js - Pinch To Zoom a due dita e Mirino Stabilizzato */

window.isPanoramica = false;
window.panoramicaCols = 5; 
var initialPinchDistance = null;
var initialCols = 5;

document.addEventListener('touchstart', function(e) {
    if (window.isPanoramica && e.touches.length === 2) {
        initialPinchDistance = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
        );
        initialCols = window.panoramicaCols;
    }
}, {passive: false});

document.addEventListener('touchmove', function(e) {
    if (window.isPanoramica && e.touches.length === 2) {
        if (initialPinchDistance) {
            var currentDistance = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );
            
            var scale = initialPinchDistance / currentDistance; 
            var newCols = initialCols * scale;
            
            if (newCols < 1) newCols = 1;
            if (newCols > 5) newCols = 5;
            
            window.panoramicaCols = newCols;
            document.documentElement.style.setProperty('--pan-cols', window.panoramicaCols);
        }
    }
}, {passive: true});

document.addEventListener('touchend', function(e) {
    if (e.touches.length < 2) {
        initialPinchDistance = null;
    }
});

function m_togglePanoramica() {
    var grid = document.getElementById("agendaGrid");
    if(!grid) return;
    
    window.isPanoramica = !window.isPanoramica;
    
    if(window.isPanoramica) {
        grid.classList.add("panoramica-attiva");
        window.panoramicaCols = 5; 
        document.documentElement.style.setProperty('--pan-cols', 5);
    } else {
        grid.classList.remove("panoramica-attiva");
    }
}

function m_zoomToCabinaAndOra(cabNum, ora) {
    if(!window.isPanoramica) return;
    
    m_togglePanoramica(); 
    
    setTimeout(function() {
        var col = document.querySelector('.colonna[data-cab-id="' + cabNum + '"]');
        if(col) {
            col.scrollIntoView({ behavior: "instant", inline: "start", block: "start" });
            
            setTimeout(function() {
                var slot = col.querySelector('.slot[data-ora="' + ora + '"]');
                if(slot) {
                    slot.scrollIntoView({ behavior: "smooth", block: "center" });
                    
                    var oldBg = slot.style.background;
                    slot.style.background = "rgba(56, 189, 248, 0.4)";
                    setTimeout(function(){ slot.style.background = oldBg; }, 800);
                }
            }, 100); 
        }
    }, 350); 
}