// Volterra EV Charging Station Locator - Main Application Controller

// Global App State
const state = {
  map: null,
  tileLayer: null,
  currentTheme: 'light',
  currentUser: null, // Holds session user details if logged in
  userLocation: { lat: 28.6139, lng: 77.2090 }, // Default New Delhi coords
  hasUserLocation: false,
  userMarker: null,
  stations: [],
  filteredStations: [],
  selectedStation: null,
  activeRouteLine: null,
  activeBooking: null, // { stationId, connector, startTime, timerId, endTime }
  activeFilters: {
    connector: 'all',
    speed: 'all',
    status: 'all',
    vehicle: 'all'
  }
};

// UI Elements
const els = {
  sidebar: document.getElementById('app-sidebar'),
  sidebarToggleBtn: document.getElementById('sidebar-toggle-btn'),
  sidebarToggleIcon: document.getElementById('sidebar-toggle-icon'),
  searchInput: document.getElementById('search-input-field'),
  locateMeBtn: document.getElementById('locate-me-btn'),
  filterHeader: document.getElementById('filter-header-btn'),
  filterArrowIcon: document.getElementById('filter-arrow-icon'),
  filterDrawer: document.getElementById('filter-drawer-section'),
  stationListContainer: document.getElementById('station-list-container'),
  resultsCount: document.getElementById('results-count'),
  
  // Drawer elements
  detailsDrawer: document.getElementById('details-drawer-panel'),
  closeDetailsBtn: document.getElementById('close-details-btn'),
  drawerStationName: document.getElementById('drawer-station-name'),
  drawerStationAddress: document.getElementById('drawer-station-address'),
  drawerStationDistance: document.getElementById('drawer-station-distance'),
  drawerStationTime: document.getElementById('drawer-station-time'),
  drawerStationStatus: document.getElementById('drawer-station-status'),
  drawerStatusText: document.getElementById('drawer-status-text'),
  drawerConnectorsList: document.getElementById('drawer-connectors-list'),
  drawerPricingRate: document.getElementById('drawer-pricing-rate'),
  drawerAmenities: document.querySelectorAll('.amenity-badge'),
  
  // Booking status & panels
  activeBookingIndicator: document.getElementById('active-booking-indicator'),
  bookingTimerCountdown: document.getElementById('booking-timer-countdown'),
  bookingConnectorDesc: document.getElementById('booking-connector-desc'),
  cancelBookingBtn: document.getElementById('cancel-booking-btn'),
  navDirectionsPanel: document.getElementById('nav-directions-panel'),
  directionsStepsList: document.getElementById('directions-steps-list'),
  
  // Drawer Action Buttons
  navigateStationBtn: document.getElementById('navigate-station-btn'),
  reserveStationBtn: document.getElementById('reserve-station-btn'),
  
  // Modal booking elements
  reservationModal: document.getElementById('reservation-modal-overlay'),
  closeBookingModalBtn: document.getElementById('close-booking-modal-btn'),
  bookingForm: document.getElementById('booking-input-form'),
  bookingConnectorSelect: document.getElementById('booking-connector-select'),
  bookingTimeInput: document.getElementById('booking-time-input'),
  btnCancelBooking: document.getElementById('btn-cancel-booking'),

  // Login elements
  loginOverlay: document.getElementById('login-overlay-portal'),
  loginForm: document.getElementById('login-form-submit'),
  loginEmailInput: document.getElementById('login-email-input'),
  loginEmailError: document.getElementById('login-email-error'),
  loginPasswordInput: document.getElementById('login-password-input'),
  loginPasswordError: document.getElementById('login-password-error'),
  loginBtnSubmit: document.getElementById('login-btn-submit'),
  loginBtnText: document.getElementById('login-btn-text'),
  loginBtnSpinner: document.getElementById('login-btn-spinner'),
  loginGuestBtn: document.getElementById('login-guest-btn'),
  googleLoginBtn: document.getElementById('login-google-btn'),
  appleLoginBtn: document.getElementById('login-apple-btn'),
  mainAppContainer: document.getElementById('main-app-container'),
  
  // User profile block elements
  userProfileMenuContainer: document.getElementById('user-profile-menu-container'),
  userProfileAvatarBtn: document.getElementById('user-profile-avatar-btn'),
  userProfileDropdown: document.getElementById('user-profile-dropdown'),
  userDropdownName: document.getElementById('user-dropdown-name'),
  userDropdownEmail: document.getElementById('user-dropdown-email'),
  logoutBtnSubmit: document.getElementById('logout-btn-submit')
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
  initMap();
  setupEventListeners();
  checkActiveSession(); // Verify user session before geolocation
  
  // Start the live occupancy simulator every 15 seconds
  setInterval(simulateLiveOccupancyUpdates, 15000);
});

// Map Initialization
function initMap() {
  // Set up the Leaflet Map centered on default coordinates
  state.map = L.map('map', {
    zoomControl: false, // Hide default to place customized zoom controls
    minZoom: 3,
    maxZoom: 18
  }).setView([state.userLocation.lat, state.userLocation.lng], 13);

  // Define layers
  state.mapLayers = {
    detailed: L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19
    }),
    satellite: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community',
      maxZoom: 19
    }),
    lightVector: L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 20
    }),
    darkVector: L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 20
    })
  };

  // Set default tile layer to Detailed Map (rich colored street map)
  state.tileLayer = state.mapLayers.detailed;
  state.tileLayer.addTo(state.map);

  // Add Leaflet base layers switcher control
  const baseMaps = {
    "<span class='map-layer-opt'><i class='fa-solid fa-map' style='margin-right:6px;'></i>Detailed Map</span>": state.mapLayers.detailed,
    "<span class='map-layer-opt'><i class='fa-solid fa-earth-americas' style='margin-right:6px;'></i>Satellite View</span>": state.mapLayers.satellite,
    "<span class='map-layer-opt'><i class='fa-solid fa-circle-half-stroke' style='margin-right:6px;'></i>Vector Light</span>": state.mapLayers.lightVector,
    "<span class='map-layer-opt'><i class='fa-solid fa-moon' style='margin-right:6px;'></i>Vector Dark</span>": state.mapLayers.darkVector
  };

  L.control.layers(baseMaps, null, { position: 'bottomright' }).addTo(state.map);

  // Re-position custom zoom control to bottom right (out of the sidebar's way)
  L.control.zoom({
    position: 'bottomright'
  }).addTo(state.map);
}

// Setup Event Handlers
function setupEventListeners() {
  // Sidebar Toggle
  els.sidebarToggleBtn.addEventListener('click', toggleSidebar);

  // Collapsible Filters
  els.filterHeader.addEventListener('click', toggleFilterDrawer);

  // Filter Chips click handlers
  document.querySelectorAll('.filter-chip').forEach(chip => {
    chip.addEventListener('click', (e) => {
      const type = e.target.getAttribute('data-filter');
      const val = e.target.getAttribute('data-val');
      
      // Update chips UI
      document.querySelectorAll(`.filter-chip[data-filter="${type}"]`).forEach(c => c.classList.remove('active'));
      e.target.classList.add('active');
      
      // Update filters state & Apply
      state.activeFilters[type] = val;
      applyFilters();
    });
  });

  // Locate Me Button
  els.locateMeBtn.addEventListener('click', () => attemptGeolocation(true));

  // Search input handlers
  els.searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      performSearch(els.searchInput.value);
    }
  });

  // Details drawer close
  els.closeDetailsBtn.addEventListener('click', closeDetailsDrawer);

  // Drawer action buttons
  els.navigateStationBtn.addEventListener('click', navigateToSelectedStation);
  els.reserveStationBtn.addEventListener('click', openBookingModal);

  // Modal close buttons
  els.closeBookingModalBtn.addEventListener('click', closeBookingModal);
  els.btnCancelBooking.addEventListener('click', closeBookingModal);

  // Booking submit
  els.bookingForm.addEventListener('submit', handleConfirmBooking);
  els.cancelBookingBtn.addEventListener('click', cancelActiveBooking);

  // Global vehicle selector
  const vehicleSelect = document.getElementById('global-vehicle-select');
  if (vehicleSelect) {
    vehicleSelect.addEventListener('change', (e) => {
      state.activeFilters.vehicle = e.target.value;
      applyFilters();
    });
  }

  // Theme Toggle listener
  const themeToggle = document.getElementById('theme-toggle-btn');
  if (themeToggle) {
    themeToggle.addEventListener('click', toggleAppTheme);
  }

  // Login form submit listener
  if (els.loginForm) {
    els.loginForm.addEventListener('submit', handleLoginSubmit);
  }

  // Guest login button listener
  if (els.loginGuestBtn) {
    els.loginGuestBtn.addEventListener('click', () => handleLoginSuccess('guest@volterra.io', 'Guest User'));
  }

  // Social log-in button listeners
  if (els.googleLoginBtn) {
    els.googleLoginBtn.addEventListener('click', () => handleLoginSuccess('user.google@gmail.com', 'Google User'));
  }
  if (els.appleLoginBtn) {
    els.appleLoginBtn.addEventListener('click', () => handleLoginSuccess('user.apple@icloud.com', 'Apple User'));
  }

  // User Profile Dropdown toggler
  if (els.userProfileAvatarBtn) {
    els.userProfileAvatarBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      els.userProfileDropdown.classList.toggle('active');
    });
  }

  // Sign-out action listener
  if (els.logoutBtnSubmit) {
    els.logoutBtnSubmit.addEventListener('click', handleSignOut);
  }

  // Click outside to close user dropdown
  document.addEventListener('click', (e) => {
    if (els.userProfileDropdown && els.userProfileDropdown.classList.contains('active')) {
      if (!els.userProfileMenuContainer.contains(e.target)) {
        els.userProfileDropdown.classList.remove('active');
      }
    }
  });
}

// Toggle Sidebar collapse
function toggleSidebar() {
  els.sidebar.classList.toggle('collapsed');
  
  if (els.sidebar.classList.contains('collapsed')) {
    els.sidebarToggleIcon.className = 'fa-solid fa-chevron-right';
  } else {
    els.sidebarToggleIcon.className = 'fa-solid fa-chevron-left';
  }
  
  // Invalidate map size so it fits container after layout change
  setTimeout(() => {
    state.map.invalidateSize({ animate: true });
  }, 300);
}

// Toggle Filter panel visibility
function toggleFilterDrawer() {
  els.filterDrawer.classList.toggle('collapsed');
  els.filterArrowIcon.classList.toggle('fa-chevron-down');
  els.filterArrowIcon.classList.toggle('fa-chevron-up');
}

// Geolocation Logic
function attemptGeolocation(isManual = false) {
  // Immediately initialize map and seed mock stations so the UI is active and responsive instantly
  if (!state.hasUserLocation) {
    state.map.setView([state.userLocation.lat, state.userLocation.lng], 13);
    updateUserMarker();
    generateMockStationsAndDisplay();
  }
  
  if (!navigator.geolocation) {
    console.warn("Geolocation is not supported by this browser.");
    if (isManual) handleLocationError("not-supported");
    return;
  }

  const options = {
    enableHighAccuracy: true,
    timeout: 10000,
    maximumAge: 0
  };

  navigator.geolocation.getCurrentPosition(
    (position) => {
      state.userLocation = {
        lat: position.coords.latitude,
        lng: position.coords.longitude
      };
      state.hasUserLocation = true;
      
      // Smoothly re-center map to the user's GPS coordinates
      state.map.setView([state.userLocation.lat, state.userLocation.lng], 14);
      
      // Update User representation pulsing beacon
      updateUserMarker();
      
      // Re-generate nearby charging stations around actual location
      generateStationsNearby();

      if (isManual) {
        showToastAlert("Location Updated", "Centered map on your GPS coordinates.", "available-update", "fa-solid fa-location-crosshairs");
      }
    },
    (error) => {
      console.warn(`Geolocation error (${error.code}): ${error.message}`);
      if (isManual) handleLocationError(error.code);
    },
    options
  );
}

// Generate stations wrapper to avoid duplicate list clears
function generateMockStationsAndDisplay() {
  generateStationsNearby();
}

// Handle Geolocation Fallback
function handleLocationError(reason) {
  // Set default view anyway
  state.map.setView([state.userLocation.lat, state.userLocation.lng], 13);
  updateUserMarker();
  generateStationsNearby();
  
  let noticeMsg = "Unable to get GPS location. Showing stations in New Delhi default location.";
  if (reason === "not-supported") noticeMsg = "Browser doesn't support geolocation. Showing default stations.";
  
  // Show a toast or small temporary banner
  const banner = document.createElement('div');
  banner.style.cssText = `
    position: absolute; top: 20px; left: 50%; transform: translateX(-50%);
    background: rgba(255, 94, 98, 0.95); color: #fff; padding: 10px 20px;
    border-radius: 30px; font-size: 0.85rem; font-weight: 500; z-index: 99;
    box-shadow: 0 4px 15px rgba(0,0,0,0.3); transition: opacity 0.5s;
  `;
  banner.textContent = noticeMsg;
  document.body.appendChild(banner);
  
  setTimeout(() => {
    banner.style.opacity = '0';
    setTimeout(() => banner.remove(), 500);
  }, 4000);
}

// Update User Pulsing Marker on Map
function updateUserMarker() {
  if (state.userMarker) {
    state.userMarker.setLatLng([state.userLocation.lat, state.userLocation.lng]);
  } else {
    const userIcon = L.divIcon({
      className: 'user-location-marker',
      html: '<div class="user-location-dot"></div><div class="user-location-pulse"></div>',
      iconSize: [14, 14],
      iconAnchor: [7, 7]
    });
    
    state.userMarker = L.marker([state.userLocation.lat, state.userLocation.lng], { icon: userIcon })
      .addTo(state.map)
      .bindTooltip("You are here", { direction: 'top', offset: [0, -5] });
  }
}

// Generate Mock Stations based on center coordinate
function generateStationsNearby() {
  const centerLat = state.userLocation.lat;
  const centerLng = state.userLocation.lng;
  
  const stationNames = [
    "Volterra Supercharge Hub",
    "Tesla Supercharger Network",
    "Tata Power EZ Charge",
    "Ather Grid Fast Charger",
    "Jio-bp Pulse station",
    "Magenta ChargeGrid",
    "PlugNgo Station",
    "Zeon Charging Hub",
    "Fortum Charge & Drive"
  ];

  const streets = [
    "Ring Road, Sector 4",
    "Inner Circle, Connaught Place",
    "Mahatma Gandhi Road",
    "Main Highway Toll, Block B",
    "Park Plaza Avenue",
    "DLF Commercial Complex",
    "Metro Station Plaza",
    "Tech Park Gate 2",
    "Industrial Estate Bypass"
  ];

  const connectorPool = [
    { type: 'CCS', power: '150 kW', icon: 'fa-plug' },
    { type: 'Tesla', power: '250 kW', icon: 'fa-bolt' },
    { type: 'CHAdeMO', power: '50 kW', icon: 'fa-plug-circle-bolt' },
    { type: 'Type 2', power: '22 kW', icon: 'fa-charging-station' }
  ];

  const newStations = [];
  
  // Seed stations randomly in circular radius
  for (let i = 0; i < stationNames.length; i++) {
    // Math.random circular distribution
    const r = (0.005 + Math.random() * 0.045); // ~0.5km to ~5km distance
    const theta = Math.random() * 2 * Math.PI;
    
    const lat = centerLat + r * Math.cos(theta);
    const lng = centerLng + r * Math.sin(theta);
    
    const distance = calculateDistance(centerLat, centerLng, lat, lng);
    
    // Randomize specs
    const statusRand = Math.random();
    let status = 'available';
    if (statusRand > 0.65) status = 'busy';
    if (statusRand > 0.90) status = 'offline';
    
    // Choose 1-3 random connectors
    const numConnectors = Math.floor(Math.random() * 3) + 1;
    const connectors = [];
    const usedTypes = new Set();
    
    for (let c = 0; c < numConnectors; c++) {
      const connType = connectorPool[Math.floor(Math.random() * connectorPool.length)];
      if (usedTypes.has(connType.type)) continue;
      usedTypes.add(connType.type);
      
      const total = Math.floor(Math.random() * 6) + 2; // 2 to 8 total
      const available = status === 'available' ? Math.floor(Math.random() * total) + 1 : (status === 'busy' ? 0 : 0);
      
      connectors.push({
        id: `c-${i}-${c}`,
        type: connType.type,
        power: connType.power,
        icon: connType.icon,
        total: total,
        available: available
      });
    }
    
    // Recalculate status based on connector occupancy
    const totalAvail = connectors.reduce((sum, item) => sum + item.available, 0);
    if (status !== 'offline') {
      status = totalAvail > 0 ? 'available' : 'busy';
    }

    const price = (0.25 + Math.random() * 0.25).toFixed(2); // $0.25 to $0.50

    // Randomize amenities
    const amenities = [];
    if (Math.random() > 0.3) amenities.push('food');
    if (Math.random() > 0.2) amenities.push('coffee');
    if (Math.random() > 0.5) amenities.push('shopping');
    if (Math.random() > 0.4) amenities.push('wifi');

    newStations.push({
      id: `station-${i}`,
      name: stationNames[i],
      address: streets[i] + `, Region ${i+1}`,
      lat: lat,
      lng: lng,
      distance: distance,
      status: status,
      connectors: connectors,
      price: price,
      amenities: amenities
    });
  }

  // Sort by distance (closest first)
  newStations.sort((a, b) => a.distance - b.distance);
  
  state.stations = newStations;
  state.filteredStations = [...newStations];
  
  // Clear any existing route/details
  clearActiveRoute();
  closeDetailsDrawer();
  
  // Render markers and list
  renderStationMarkers();
  renderStationList();
}

// Haversine Distance computation
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

// Render Leaflet Station Markers
let stationMarkersGroup = null;

function renderStationMarkers() {
  if (stationMarkersGroup) {
    state.map.removeLayer(stationMarkersGroup);
  }
  
  stationMarkersGroup = L.layerGroup().addTo(state.map);
  
  state.filteredStations.forEach(station => {
    const iconColor = station.status === 'available' ? 'available' : (station.status === 'busy' ? 'busy' : 'offline');
    const markerIcon = L.divIcon({
      className: `station-map-marker ${iconColor} ${state.selectedStation?.id === station.id ? 'active-selection' : ''}`,
      html: '<i class="fa-solid fa-charging-station"></i>',
      iconSize: [32, 32],
      iconAnchor: [16, 16]
    });
    
    const marker = L.marker([station.lat, station.lng], { icon: markerIcon })
      .addTo(stationMarkersGroup);
      
    // Set custom data reference on marker object
    marker.stationId = station.id;
    
    // Event actions
    marker.on('click', () => {
      selectStation(station.id, true);
    });

    // Custom dark popup tooltip
    const popupHtml = `
      <div class="leaflet-popup-title">${station.name}</div>
      <div class="leaflet-popup-meta">
        <span style="color: ${station.status === 'available' ? 'var(--status-available)' : (station.status === 'busy' ? 'var(--status-busy)' : 'var(--status-offline)')}">
          <i class="fa-solid fa-circle" style="font-size: 0.5rem; margin-right: 4px;"></i>${station.status.toUpperCase()}
        </span>
        <span>&bull;</span>
        <span>${station.distance.toFixed(1)} km</span>
      </div>
    `;
    marker.bindTooltip(popupHtml, { direction: 'top', offset: [0, -10] });
  });
}

// Render Sidebar Station Cards List
function renderStationList() {
  els.stationListContainer.innerHTML = '';
  
  els.resultsCount.textContent = `Found ${state.filteredStations.length} stations nearby`;
  
  if (state.filteredStations.length === 0) {
    els.stationListContainer.innerHTML = `
      <div style="text-align: center; padding: 40px 0; color: var(--text-secondary);">
        <i class="fa-solid fa-face-frown" style="font-size: 2rem; color: var(--text-muted); margin-bottom: 12px;"></i>
        <p>No stations match your filters.</p>
      </div>
    `;
    return;
  }
  
  state.filteredStations.forEach(station => {
    const maxPower = getMaxPower(station.connectors);
    const card = document.createElement('div');
    
    // Determine brand class for dynamic color-coding
    let brandClass = 'brand-generic';
    const sName = station.name.toLowerCase();
    if (sName.includes("volterra")) brandClass = 'brand-volterra';
    else if (sName.includes("tesla")) brandClass = 'brand-tesla';
    else if (sName.includes("tata")) brandClass = 'brand-tata';
    else if (sName.includes("ather")) brandClass = 'brand-ather';
    else if (sName.includes("jio")) brandClass = 'brand-jio';
    else if (sName.includes("magenta")) brandClass = 'brand-magenta';
    else if (sName.includes("plug")) brandClass = 'brand-plugngo';
    else if (sName.includes("zeon")) brandClass = 'brand-zeon';
    else if (sName.includes("fortum")) brandClass = 'brand-fortum';
    
    card.className = `station-card ${brandClass} ${state.selectedStation?.id === station.id ? 'selected' : ''}`;
    card.id = `card-${station.id}`;
    
    card.innerHTML = `
      <div class="station-card-header">
        <div class="station-title">${station.name}</div>
        <div class="station-status-badge ${station.status}">
          <span class="status-dot"></span>
          ${station.status}
        </div>
      </div>
      <div class="station-address">${station.address}</div>
      <div class="station-specs">
        <div class="station-distance">${station.distance.toFixed(1)} km</div>
        <div class="spec-pill power"><i class="fa-solid fa-bolt"></i> Max ${maxPower}</div>
        <div class="spec-pill"><i class="fa-solid fa-plug"></i> ${station.connectors.length} types</div>
      </div>
    `;
    
    card.addEventListener('click', () => {
      selectStation(station.id, false);
    });
    
    els.stationListContainer.appendChild(card);
  });
}

// Helper: Get highest charging output
function getMaxPower(connectors) {
  let max = 0;
  connectors.forEach(c => {
    const num = parseInt(c.power);
    if (num > max) max = num;
  });
  return `${max} kW`;
}

// Select a Charging Station (card or marker click)
function selectStation(id, fromMap = false) {
  const station = state.stations.find(s => s.id === id);
  if (!station) return;
  
  state.selectedStation = station;
  
  // Highlight card in list
  document.querySelectorAll('.station-card').forEach(card => card.classList.remove('selected'));
  const selectedCard = document.getElementById(`card-${id}`);
  if (selectedCard) {
    selectedCard.classList.add('selected');
    // Scroll selected card into view if it was clicked on map
    if (fromMap) {
      selectedCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }
  
  // Highlight map marker scale
  renderStationMarkers(); // re-draw markers to apply scale/z-index to selected marker
  
  // Center map slightly offset to fit both marker and the details drawer
  const offsetLat = station.lat - 0.0015; // Shift center down slightly
  state.map.panTo([offsetLat, station.lng], { animate: true, duration: 0.5 });
  
  // Clear routing lines if selecting a different station
  clearActiveRoute();
  els.navDirectionsPanel.classList.remove('active');
  els.navigateStationBtn.innerHTML = '<i class="fa-solid fa-diamond-turn-right"></i> Navigate';
  els.navigateStationBtn.classList.remove('btn-secondary');
  els.navigateStationBtn.classList.add('btn-primary');
  
  // Populate & Show Drawer
  populateDetailsDrawer(station);
}

// Populate Details Sliding Panel
function populateDetailsDrawer(station) {
  els.drawerStationName.textContent = station.name;
  els.drawerStationAddress.textContent = station.address;
  els.drawerStationDistance.textContent = `${station.distance.toFixed(1)} km`;
  
  // Estimate time (roughly 2.5 mins per km in city driving)
  const timeMins = Math.max(1, Math.round(station.distance * 2.2));
  els.drawerStationTime.textContent = `${timeMins} mins away`;
  
  // Status Class & Badge Text
  els.drawerStationStatus.className = `station-status-badge ${station.status}`;
  els.drawerStatusText.textContent = station.status;
  
  // Fill Pricing
  els.drawerPricingRate.textContent = `$${station.price} / kWh`;
  
  // Fill Connectors
  els.drawerConnectorsList.innerHTML = '';
  station.connectors.forEach(conn => {
    const connectorRow = document.createElement('div');
    const typeClass = conn.type.toLowerCase().replace(' ', '');
    connectorRow.className = `connector-row type-${typeClass}`;
    
    let availText = `${conn.available} / ${conn.total} available`;
    let availClass = '';
    if (conn.available === 0) {
      availText = 'Fully occupied';
      availClass = 'full';
    }
    
    // Check if we have an active booking on this connector
    if (state.activeBooking && state.activeBooking.stationId === station.id && state.activeBooking.connectorId === conn.id) {
      availText = 'Reserved by you';
    }

    connectorRow.innerHTML = `
      <div class="connector-type-info">
        <div class="connector-icon-wrapper">
          <i class="fa-solid ${conn.icon}"></i>
        </div>
        <div class="connector-details">
          <span class="connector-name">${conn.type}</span>
          <span class="connector-speed">${conn.power} output</span>
        </div>
      </div>
      <div class="connector-availability ${availClass}">${availText}</div>
    `;
    els.drawerConnectorsList.appendChild(connectorRow);
  });
  
  // Fill Amenities UI
  els.drawerAmenities.forEach(badge => {
    const amenityType = badge.getAttribute('data-amenity');
    if (station.amenities.includes(amenityType)) {
      badge.classList.add('active');
    } else {
      badge.classList.remove('active');
    }
  });

  // Verify if booking already active for this station
  updateBookingIndicatorUI();

  // Slide drawer open
  els.detailsDrawer.classList.add('active');
}

// Close Details drawer
function closeDetailsDrawer() {
  els.detailsDrawer.classList.remove('active');
  state.selectedStation = null;
  
  // Remove selection highlight in list
  document.querySelectorAll('.station-card').forEach(card => card.classList.remove('selected'));
  
  clearActiveRoute();
  renderStationMarkers();
}

// Search Geocoding via OSM Nominatim API
async function performSearch(query) {
  if (!query || query.trim() === '') return;
  
  // Show loading in count
  els.resultsCount.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Geocoding address...';
  
  try {
    const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`, {
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'Volterra-EV-Charging-Finder-Agent'
      }
    });
    
    if (!response.ok) throw new Error("Search request failed.");
    
    const results = await response.json();
    
    if (results && results.length > 0) {
      const lat = parseFloat(results[0].lat);
      const lng = parseFloat(results[0].lon);
      const displayName = results[0].display_name.split(',')[0];
      
      // Update app state user position (simulate search-centered location)
      state.userLocation = { lat, lng };
      
      // Centering map
      state.map.setView([lat, lng], 13);
      
      // Update User marker representation (can tag it as 'searched point')
      updateUserMarker();
      state.userMarker.setTooltipContent(`Center: ${displayName}`);
      
      // Re-generate stations around search point
      generateStationsNearby();
      
      // Clear input focus
      els.searchInput.blur();
    } else {
      els.resultsCount.textContent = "No results found. Try another city.";
      setTimeout(() => applyFilters(), 3000); // revert to count
    }
  } catch (error) {
    console.error("Nominatim Search Geocode error:", error);
    els.resultsCount.textContent = "Search server error. Try again.";
    setTimeout(() => applyFilters(), 3000);
  }
}

// Filtering Functionality
function applyFilters() {
  state.filteredStations = state.stations.filter(station => {
    // 1. Connector Type Filter
    let matchConnector = true;
    if (state.activeFilters.connector !== 'all') {
      matchConnector = station.connectors.some(c => c.type === state.activeFilters.connector);
    }
    
    // 2. Speed Charging Filter
    let matchSpeed = true;
    if (state.activeFilters.speed !== 'all') {
      matchSpeed = station.connectors.some(c => {
        const powerVal = parseInt(c.power);
        if (state.activeFilters.speed === 'super') return powerVal > 150;
        if (state.activeFilters.speed === 'fast') return powerVal >= 50 && powerVal <= 150;
        if (state.activeFilters.speed === 'standard') return powerVal < 50;
        return true;
      });
    }
    
    // 3. Status filter
    let matchStatus = true;
    if (state.activeFilters.status !== 'all') {
      matchStatus = station.status === state.activeFilters.status;
    }

    // 4. Vehicle Plug Compatibility Filter
    let matchVehicle = true;
    if (state.activeFilters.vehicle !== 'all') {
      matchVehicle = station.connectors.some(c => c.type === state.activeFilters.vehicle);
    }
    
    return matchConnector && matchSpeed && matchStatus && matchVehicle;
  });
  
  // Re-draw components
  renderStationMarkers();
  renderStationList();
}

// Route Navigation Simulator (Draw line & step-by-step directions)
function navigateToSelectedStation() {
  if (!state.selectedStation) return;
  
  // Toggle route line if active
  if (state.activeRouteLine) {
    clearActiveRoute();
    els.navDirectionsPanel.classList.remove('active');
    els.navigateStationBtn.innerHTML = '<i class="fa-solid fa-diamond-turn-right"></i> Navigate';
    els.navigateStationBtn.classList.remove('btn-secondary');
    els.navigateStationBtn.classList.add('btn-primary');
    return;
  }
  
  // Generate curve/bends mock coordinates for a realistic route path instead of straight line
  const start = [state.userLocation.lat, state.userLocation.lng];
  const end = [state.selectedStation.lat, state.selectedStation.lng];
  
  const routePoints = generateMockRoutePoints(start, end);
  
  // Add path on map
  state.activeRouteLine = L.polyline(routePoints, {
    color: 'var(--accent-cyan)',
    weight: 4,
    opacity: 0.85,
    lineCap: 'round',
    dashArray: '1, 8', // pulsing dashes style
    dashSpeed: 10
  }).addTo(state.map);
  
  // Zoom/Fit route in viewport
  state.map.fitBounds(state.activeRouteLine.getBounds(), {
    padding: [50, 50],
    animate: true
  });
  
  // Draw mock turn-by-turn steps
  generateMockDirectionsSteps(routePoints);
  els.navDirectionsPanel.classList.add('active');
  
  // Update navigate button to cancel/stop style
  els.navigateStationBtn.innerHTML = '<i class="fa-solid fa-xmark"></i> Stop Route';
  els.navigateStationBtn.classList.remove('btn-primary');
  els.navigateStationBtn.classList.add('btn-secondary');
}

// Generate realistic road paths with a couple grid turns
function generateMockRoutePoints(start, end) {
  const points = [start];
  
  // Calculate delta splits
  const dLat = end[0] - start[0];
  const dLng = end[1] - start[1];
  
  // Turn 1 (Grid corner style)
  const turn1 = [start[0] + dLat * 0.4, start[1] + dLng * 0.1];
  // Turn 2
  const turn2 = [start[0] + dLat * 0.4, start[1] + dLng * 0.85];
  // Turn 3
  const turn3 = [start[0] + dLat * 0.95, start[1] + dLng * 0.85];
  
  points.push(turn1, turn2, turn3, end);
  return points;
}

// Populate mock turn by turn list directions
function generateMockDirectionsSteps(points) {
  els.directionsStepsList.innerHTML = '';
  
  const stepsText = [
    "Head out East on Main Avenue toward Sector Gateway.",
    "Turn left at the traffic signal onto bypass road link.",
    "Keep right at the fork and merge onto Highway Road.",
    "Prepare to turn left. Turn left in 250 meters.",
    "Arrived! The charging station will be on your left."
  ];

  const icons = [
    "fa-arrow-up-long",
    "fa-arrow-turn-up",
    "fa-arrows-split-up-and-left",
    "fa-arrow-left",
    "fa-location-dot"
  ];
  
  stepsText.forEach((txt, idx) => {
    const step = document.createElement('div');
    step.className = 'direction-step';
    step.innerHTML = `
      <i class="fa-solid ${icons[idx]}"></i>
      <span>${txt}</span>
    `;
    els.directionsStepsList.appendChild(step);
  });
}

// Clear active route layer
function clearActiveRoute() {
  if (state.activeRouteLine) {
    state.map.removeLayer(state.activeRouteLine);
    state.activeRouteLine = null;
  }
}

// Booking System - Open Slot Selection Modal
function openBookingModal() {
  if (!state.selectedStation) return;
  
  // If station offline, alert
  if (state.selectedStation.status === 'offline') {
    alert("This charging station is offline for maintenance and cannot be reserved.");
    return;
  }
  
  // If active reservation exists somewhere else
  if (state.activeBooking && state.activeBooking.stationId !== state.selectedStation.id) {
    alert(`You already have an active reservation at ${state.activeBooking.stationName}. Please cancel it before booking a new one.`);
    return;
  }
  
  // Populate Select drop-down with station's connectors
  els.bookingConnectorSelect.innerHTML = '';
  state.selectedStation.connectors.forEach(c => {
    const option = document.createElement('option');
    option.value = c.id;
    option.textContent = `${c.type} (${c.power}) - ${c.available > 0 ? 'Available' : 'Occupied (Reserved)'}`;
    els.bookingConnectorSelect.appendChild(option);
  });
  
  // Open modal
  els.reservationModal.classList.add('active');
}

// Close Booking Modal
function closeBookingModal() {
  els.reservationModal.classList.remove('active');
}

// Confirm reservation click handler
function handleConfirmBooking(e) {
  e.preventDefault();
  
  const station = state.selectedStation;
  const connectorId = els.bookingConnectorSelect.value;
  const connector = station.connectors.find(c => c.id === connectorId);
  const time = els.bookingTimeInput.value;
  const vehicle = els.bookingVehicleSelect.options[els.bookingVehicleSelect.selectedIndex].text;
  
  closeBookingModal();
  
  // Set active booking state
  const totalSeconds = 1800; // 30 minutes countdown timer simulation
  
  // Stop existing timer if any
  if (state.activeBooking?.timerId) {
    clearInterval(state.activeBooking.timerId);
  }
  
  state.activeBooking = {
    stationId: station.id,
    stationName: station.name,
    connectorId: connectorId,
    connectorName: `${connector.type} (${connector.power})`,
    startTime: time,
    vehicle: vehicle,
    remainingSeconds: totalSeconds
  };
  
  // Change station connector availability locally to reflect reservation
  if (connector.available > 0) {
    connector.available -= 1;
  }
  
  // Update state status to Reserved (available/busy changes)
  const totalAvail = station.connectors.reduce((sum, item) => sum + item.available, 0);
  if (totalAvail === 0) {
    station.status = 'busy';
  }
  
  // Refresh UI list and markers
  applyFilters();
  populateDetailsDrawer(station);
  
  // Start countdown ticks
  state.activeBooking.timerId = setInterval(tickBookingTimer, 1000);
}

// Timer Tick Countdown
function tickBookingTimer() {
  if (!state.activeBooking) return;
  
  state.activeBooking.remainingSeconds -= 1;
  
  if (state.activeBooking.remainingSeconds <= 0) {
    clearInterval(state.activeBooking.timerId);
    cancelActiveBooking();
    alert("Your charging station reservation duration has expired.");
  } else {
    // Format minutes:seconds
    const m = Math.floor(state.activeBooking.remainingSeconds / 60);
    const s = state.activeBooking.remainingSeconds % 60;
    const formattedTime = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    
    // Update drawer timer displays
    els.bookingTimerCountdown.textContent = formattedTime;
  }
}

// Cancel booking reservation
function cancelActiveBooking() {
  if (!state.activeBooking) return;
  
  clearInterval(state.activeBooking.timerId);
  
  const bookedStation = state.stations.find(s => s.id === state.activeBooking.stationId);
  if (bookedStation) {
    const connector = bookedStation.connectors.find(c => c.id === state.activeBooking.connectorId);
    if (connector) {
      connector.available = Math.min(connector.total, connector.available + 1);
    }
    
    // Reset status
    const totalAvail = bookedStation.connectors.reduce((sum, item) => sum + item.available, 0);
    bookedStation.status = totalAvail > 0 ? 'available' : 'busy';
  }
  
  state.activeBooking = null;
  
  // Refresh UI
  applyFilters();
  
  if (state.selectedStation) {
    populateDetailsDrawer(state.selectedStation);
  }
}

// Toggle booking status active indicator panel
function updateBookingIndicatorUI() {
  if (state.activeBooking && state.selectedStation?.id === state.activeBooking.stationId) {
    els.activeBookingIndicator.classList.add('active');
    els.bookingConnectorDesc.textContent = `${state.activeBooking.connectorName} - Reserved for ${state.activeBooking.vehicle}`;
    
    // Disable book button, show booked status
    els.reserveStationBtn.innerHTML = '<i class="fa-solid fa-circle-check"></i> Booked Spot';
    els.reserveStationBtn.disabled = true;
    els.reserveStationBtn.style.opacity = '0.65';
  } else {
    els.activeBookingIndicator.classList.remove('active');
    
    // Enable book button
    els.reserveStationBtn.innerHTML = '<i class="fa-solid fa-calendar-check"></i> Book Spot';
    els.reserveStationBtn.disabled = false;
    els.reserveStationBtn.style.opacity = '1';
  }
}

// Live Occupancy Simulator
function simulateLiveOccupancyUpdates() {
  if (state.stations.length === 0) return;
  
  // Pick a random station
  const activeStations = state.stations.filter(s => s.status !== 'offline');
  if (activeStations.length === 0) return;
  
  const station = activeStations[Math.floor(Math.random() * activeStations.length)];
  
  // Skip if user has an active booking at this station to prevent overriding it
  if (state.activeBooking && state.activeBooking.stationId === station.id) return;
  
  // Pick a random connector
  const connector = station.connectors[Math.floor(Math.random() * station.connectors.length)];
  
  // Simulate connection / disconnection
  const becomingOccupied = connector.available > 0 && Math.random() > 0.45;
  let actionWord = '';
  let alertClass = '';
  let icon = '';
  
  if (becomingOccupied) {
    connector.available -= 1;
    actionWord = 'occupied';
    alertClass = 'busy-update';
    icon = 'fa-solid fa-plug-circle-xmark';
  } else {
    connector.available = Math.min(connector.total, connector.available + 1);
    actionWord = 'available';
    alertClass = 'available-update';
    icon = 'fa-solid fa-plug-circle-check';
  }
  
  // Recalculate status based on connector occupancy
  const totalAvail = station.connectors.reduce((sum, item) => sum + item.available, 0);
  station.status = totalAvail > 0 ? 'available' : 'busy';
  
  // Show toast notification
  showToastAlert(
    station.name,
    `${connector.type} charger (${connector.power}) is now ${actionWord}.`,
    alertClass,
    icon
  );
  
  // Dynamic updates if selected
  if (state.selectedStation?.id === station.id) {
    populateDetailsDrawer(station);
  }
  
  // Update map list and markers
  applyFilters();
}

// Toast Alert UI generator
function showToastAlert(title, text, alertClass, iconClass) {
  const container = document.getElementById('toast-container');
  if (!container) return;
  
  const toast = document.createElement('div');
  toast.className = `toast-msg ${alertClass}`;
  toast.innerHTML = `
    <i class="${iconClass}"></i>
    <div class="toast-body">
      <div class="toast-title">${title}</div>
      <div class="toast-text">${text}</div>
    </div>
  `;
  
  container.appendChild(toast);
  
  // Automatically slide out and remove toast after 5 seconds
  setTimeout(() => {
    toast.style.animation = 'fade-out-toast 0.5s forwards';
    setTimeout(() => {
      toast.remove();
    }, 500);
  }, 4500);
}

// Toggle Theme (Light/Dark Mode map tiles and CSS variables wrapper)
function toggleAppTheme() {
  const body = document.body;
  const themeIcon = document.getElementById('theme-toggle-icon');
  
  if (state.currentTheme === 'dark') {
    state.currentTheme = 'light';
    body.classList.add('light-theme');
    themeIcon.className = 'fa-solid fa-moon';
    themeIcon.parentElement.title = "Switch to Dark Theme";
    
    // If currently using one of the vector layers, toggle it to light
    if (state.map.hasLayer(state.mapLayers.darkVector)) {
      state.map.removeLayer(state.mapLayers.darkVector);
      state.mapLayers.lightVector.addTo(state.map);
    }
  } else {
    state.currentTheme = 'dark';
    body.classList.remove('light-theme');
    themeIcon.className = 'fa-solid fa-sun';
    themeIcon.parentElement.title = "Switch to Light Theme";
    
    // If currently using one of the vector layers, toggle it to dark
    if (state.map.hasLayer(state.mapLayers.lightVector)) {
      state.map.removeLayer(state.mapLayers.lightVector);
      state.mapLayers.darkVector.addTo(state.map);
    }
  }
  
  // Re-draw station markers to refresh their visual state classes
  renderStationMarkers();
}

// Check if user session exists in LocalStorage
function checkActiveSession() {
  const sessionData = localStorage.getItem('volterra_session');
  if (sessionData) {
    try {
      const session = JSON.parse(sessionData);
      state.currentUser = session;
      applyLoginSuccessState(session.email, session.name);
      
      // Auto-trigger geolocation for logged-in user
      attemptGeolocation();
    } catch (err) {
      console.error("Failed to restore session: ", err);
      showLoggedOutState();
    }
  } else {
    showLoggedOutState();
  }
}

// Show the guest/logged-out state
function showLoggedOutState() {
  els.mainAppContainer.classList.add('blurred');
  els.loginOverlay.classList.add('active');
  els.stationListContainer.innerHTML = `
    <div style="text-align: center; padding: 40px 0; color: var(--text-secondary);">
      <i class="fa-solid fa-lock" style="font-size: 2rem; color: var(--text-muted); margin-bottom: 12px;"></i>
      <p>Please sign in to view nearby EV charging stations.</p>
    </div>
  `;
}

// Perform credentials submission validation
function handleLoginSubmit(e) {
  e.preventDefault();
  
  const email = els.loginEmailInput.value.trim();
  const password = els.loginPasswordInput.value;
  
  // Basic validation check
  if (!email || !password) return;

  // Domain restriction: Only @gmail.com allowed
  if (!email.toLowerCase().endsWith('@gmail.com')) {
    els.loginEmailError.style.display = 'block';
    els.loginEmailInput.style.borderColor = 'var(--status-offline)';
    return;
  } else {
    els.loginEmailError.style.display = 'none';
    els.loginEmailInput.style.borderColor = '';
  }

  // Retrieve local credentials database
  let credentials = {};
  try {
    const saved = localStorage.getItem('volterra_credentials');
    if (saved) credentials = JSON.parse(saved);
  } catch (err) {
    console.error("Failed to load credential database:", err);
  }

  // Verify password if email is registered
  const userKey = email.toLowerCase();
  if (credentials[userKey]) {
    if (credentials[userKey] !== password) {
      els.loginPasswordError.style.display = 'block';
      els.loginPasswordInput.style.borderColor = 'var(--status-offline)';
      return;
    }
  }
  
  els.loginPasswordError.style.display = 'none';
  els.loginPasswordInput.style.borderColor = '';
  
  // Show spinner, disable button
  els.loginBtnSpinner.style.display = 'inline-block';
  els.loginBtnText.textContent = 'Verifying...';
  els.loginBtnSubmit.disabled = true;
  
  // Simulate network check
  setTimeout(() => {
    // If it's a new account, save credentials in database
    if (!credentials[userKey]) {
      credentials[userKey] = password;
      try {
        localStorage.setItem('volterra_credentials', JSON.stringify(credentials));
      } catch (err) {
        console.error("Failed to save credentials:", err);
      }
    }

    // Reset login button UI
    els.loginBtnSpinner.style.display = 'none';
    els.loginBtnText.textContent = 'Sign In';
    els.loginBtnSubmit.disabled = false;
    
    // Clear credentials
    els.loginEmailInput.value = '';
    els.loginPasswordInput.value = '';
    
    // Success login
    handleLoginSuccess(email, email.split('@')[0]);
  }, 1000);
}

// Apply login states on success
function handleLoginSuccess(email, name) {
  state.currentUser = { email, name };
  
  // Save credentials in local storage
  localStorage.setItem('volterra_session', JSON.stringify({ email, name }));
  
  applyLoginSuccessState(email, name);
  
  // Trigger Geolocation
  attemptGeolocation();
  
  // Display toast greeting
  showToastAlert("Logged In", `Welcome back, ${name}!`, "available-update", "fa-solid fa-circle-user");
}

// Apply profile DOM UI states
function applyLoginSuccessState(email, name) {
  // Unblur App container and slide login card away
  els.mainAppContainer.classList.remove('blurred');
  els.loginOverlay.classList.remove('active');
  
  // Configure avatar badges
  els.userDropdownName.textContent = name;
  els.userDropdownEmail.textContent = email;
  els.userProfileMenuContainer.style.display = 'block';
}

// Handle Sign out session clearing
function handleSignOut() {
  localStorage.removeItem('volterra_session');
  state.currentUser = null;
  
  // Hide details and directions
  closeDetailsDrawer();
  clearActiveRoute();
  
  // Hide dropdown menu and profile badge
  els.userProfileDropdown.classList.remove('active');
  els.userProfileMenuContainer.style.display = 'none';
  
  // Trigger overlay and blur app
  showLoggedOutState();
  
  // Push notification toast
  showToastAlert("Logged Out", "You have successfully signed out.", "offline-update", "fa-solid fa-right-from-bracket");
}


