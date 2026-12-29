# JAIPUR — Open World Heritage Drive & Metro

A 3D open-world driving & exploration web game built with **Three.js** and **Vite**, celebrating Jaipur's iconic heritage landmarks, modern skyline, and the rideable **Jaipur Metro Pink Line**.

## Landmarks Included (10)
1. **Hawa Mahal** — 5-tier honeycomb pink sandstone façade, *jharokhas*, *jali* lattice, and *chhatri* cupolas
2. **Badi Chaupar** — Seamless roundabout plaza with central turquoise fountain pavilion
3. **City Palace & Jantar Mantar** — *Chandra Mahal*, arched *Mubarak Mahal*, *Samrat Yantra* sundial, and *Rama Yantra*
4. **Albert Hall Museum** — Indo-Saracenic sandstone museum in palm-lined *Ram Niwas Garden*
5. **Patrika Gate** — Vibrant rainbow-painted 9-arch gateway at *Jawahar Circle*
6. **World Trade Park (WTP)** — Twin reflective blue-glass angled towers with elevated skywalk bridge
7. **Jal Mahal** — Floating 4-chhatri Rajput water palace on *Man Sagar Lake*
8. **Nahargarh Fort** — Winding Aravalli Ghat switchbacks up to *Madhavendra Bhawan*
9. **Jaigarh Fort** — High-ridge fortress featuring the historic *Jaivana Cannon*
10. **Amer Fort** — *Suraj Pol* gate, *Ganesh Pol*, golden chhatris, and waving Rajput flags

## Rideable Jaipur Metro Pink Line (11 Stations)
Drive up to any station's glowing pink boarding pad and press **`E`** (or click **`METRO`**) to ride the elevated 3-car silver-and-pink train between all 11 stations:
`Mansarovar` → `New Aatish Market` → `Vivek Vihar` → `Shyam Nagar` → `Ram Nagar` → `Civil Lines` → `Railway Station` → `Sindhi Camp` → `Chandpole` → `Chhoti Chaupar` → `Badi Chaupar`

## Controls
- **`W` / `A` / `S` / `D`** or **Arrow Keys**: Drive & steer (or change Metro direction)
- **`Space`**: Drift (recharges Nitro)
- **`Shift` / `N`**: Nitro Boost
- **`E`**: Board / Exit Jaipur Metro at nearest station
- **`Tab`**: Open World Map & Fast Travel
- **`C`**: Cycle camera views (Chase / Wide / Hood / Aerial — or Exterior / Window / Driver Cab on Metro)
- **`R`**: Reset car to nearest landmark
- **`M`**: Mute / unmute procedural Web Audio engine

## Local Development
```bash
npm install
npm run dev
```

## Production Build
```bash
npm run build
npm run preview
```

Automatically deployed to **GitHub Pages** via `.github/workflows/deploy.yml` on every push to `main`.
