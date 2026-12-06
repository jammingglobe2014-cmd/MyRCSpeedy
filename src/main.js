import { BleClient } from '@capacitor-community/bluetooth-le';


  const SERVICE_UUID = "6e400001-b5a3-f393-e0a9-e50e24dcca9e";
  const CHARACTERISTIC_UUID_RX = "6e400002-b5a3-f393-e0a9-e50e24dcca9e";
  const CHARACTERISTIC_UUID_TX = "6e400003-b5a3-f393-e0a9-e50e24dcca9e";

  let deviceId = null;
  let currentSessionMaxSpeed = 0.0;

  async function connectBLE() {
    try {
      await BleClient.initialize({ androidNeverForLocation: true });
      const device = await BleClient.requestDevice({
        name: 'ATGM336H_Race_Tester',
        optionalServices: [SERVICE_UUID]
      });
      deviceId = device.deviceId;
      await BleClient.connect(deviceId, () => {
        deviceId = null;
        alert("BLE terputus. Sila sambung semula.");
      });
      await BleClient.startNotifications(deviceId, SERVICE_UUID, CHARACTERISTIC_UUID_TX, (value) => {
        handleData({ target: { value } });
      });
      alert("BLE Berjaya Disambung!");
    } catch (e) { alert("Ralat BLE: " + (e.message || e)); }
  }

  function handleData(event) {
    const raw = new TextDecoder().decode(event.target.value).trim();
    const parts = raw.split('|');
    if (parts.length >= 7) {
      const main = parts[0].split(',');
      document.getElementById('liveSpeed').innerText = main[0];
      currentSessionMaxSpeed = parseFloat(main[1]);
      document.getElementById('maxSpeed').innerText = currentSessionMaxSpeed.toFixed(1) + " km/h";
      document.getElementById('satLock').innerText = main[4] + " / " + (main[5] == "1" ? "YES" : "NO");

      let isDragRun = main[6] == "1";
      let isDragDone = main[7] == "1";
      let dragTime = parseFloat(main[8]);
      let dragTrap = parseFloat(main[9]);
      let dragDist = parseFloat(main[10]);

      document.getElementById('dragDist').innerText = dragDist.toFixed(1) + "m";
      document.getElementById('dragTrap').innerText = dragTrap.toFixed(1) + " km/h";
      
      if (isDragDone) {
        document.getElementById('dragStatus').innerText = "SELESAI (FINISH)!";
        document.getElementById('dragTime').innerText = dragTime.toFixed(2) + " s";
      } else if (isDragRun) {
        document.getElementById('dragStatus').innerText = "SEDANG BERLARI (DRAG 40M)...";
        document.getElementById('dragTime').innerText = "Berlari...";
      } else {
        document.getElementById('dragStatus').innerText = "Bersedia di Start Line...";
        document.getElementById('dragTime').innerText = "0.00 s";
      }

      let phaseNum = main[2];
      let isRunning = main[3] == "1";
      document.getElementById('phaseStatus').innerText = isRunning ? `Phase ${phaseNum} Sedang Berjalan...` : `Menunggu Phase ${phaseNum}...`;

      for (let i = 1; i <= 5; i++) {
        const pData = parts[i].split(',');
        document.getElementById(`p${i}_s`).innerText = parseFloat(pData[0]).toFixed(1);
        document.getElementById(`p${i}_d`).innerText = parseFloat(pData[1]).toFixed(1) + "m";
      }

      if (parts[6]) {
        document.getElementById('rawStream').innerText = parts[6];
      }
    }
  }

  async function sendCmd(cmd) {
    if (deviceId) {
      const bytes = new TextEncoder().encode(cmd + "\n");
      await BleClient.write(deviceId, SERVICE_UUID, CHARACTERISTIC_UUID_RX, new DataView(bytes.buffer));
    }
  }

  function loadRanking() {
    let rankData = JSON.parse(localStorage.getItem('speedRanking') || '[]');
    let html = '';
    rankData.forEach((item, index) => {
      html += `<tr><td>${index + 1}</td><td>${item.name}</td><td>${item.speed.toFixed(1)} km/h</td></tr>`;
    });
    document.getElementById('rankingTable').innerHTML = html;
  }

  function saveToRanking() {
    let name = document.getElementById('driverName').value.trim();
    if (!name) { alert("Sila masukkan nama!"); return; }
    if (currentSessionMaxSpeed <= 0) { alert("Tiada rekod Max Speed untuk disimpan!"); return; }

    let rankData = JSON.parse(localStorage.getItem('speedRanking') || '[]');
    rankData.push({ name: name, speed: currentSessionMaxSpeed });
    rankData.sort((a, b) => b.speed - a.speed);
    rankData = rankData.slice(0, 10);

    localStorage.setItem('speedRanking', JSON.stringify(rankData));
    document.getElementById('driverName').value = '';
    loadRanking();
  }

  function resetRanking() {
    if (confirm("Padam semua data Top 10 Ranking?")) {
      localStorage.removeItem('speedRanking');
      loadRanking();
    }
  }

  loadRanking();

  window.connectBLE = connectBLE;
  window.sendCmd = sendCmd;
  window.saveToRanking = saveToRanking;
  window.resetRanking = resetRanking;
