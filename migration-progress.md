# JSA Gestão Financeira — Web to Native (Expo) Migration Worklist

Generated per the `expo-web-to-native` playbook (Step 1: Assess).

## 1. Architecture Cut: Screens vs Backend

- **Web App Source**: Vite + React 19 (`src/`), React Router v7, CSS modules/stylesheets, Axios client (`src/api/client.js`).
- **Backend (Stays Server-Side)**: `server/` (Express + MySQL `mysql2` + Baileys WhatsApp Bot + DANFE/XML endpoints).
  - The Expo native app will live in a dedicated `mobile/` Expo project (so the existing Vite web app & Express server continue running untouched) and communicate with the existing backend via `EXPO_PUBLIC_API_URL`.
- **Auth & Storage**:
  - Web `localStorage` / `sessionStorage` (`user`, `auth_token`, `usuario_filial`, offline caches) → `expo-secure-store` (tokens/credentials) + `@react-native-async-storage/async-storage` (caches/preferences).

## 2. Third-Party Services, SDKs & Store Review Flags

| Web Dependency / Feature | Native Replacement / Strategy | Notes / Risk |
|---|---|---|
| `react-router-dom` | `expo-router` (NativeTabs + Stack) | File-based routes in `mobile/src/app/` |
| `html5-qrcode` / `<input capture>` | `expo-camera` (`CameraView` barcode scanner) | Native live QR/barcode scanning without browser HTTP restrictions |
| `jspdf` / `jspdf-autotable` / `html2canvas` | `expo-print` + `expo-sharing` (HTML→PDF) or server-generated PDF | Browser `Blob`/`iframe` PDF viewers don't work on iOS/Android |
| `leaflet` | `react-native-maps` (or `'use dom'` map view) | Leaflet requires browser DOM |
| `react-toastify` | Native haptics (`expo-haptics`) + toast/alert banner | — |
| `@emailjs/browser` | Call backend email endpoint | Avoid browser-only SDK on native |
| PIX / Boleto (Banco Cora / Gestão de Contas) | B2B external invoicing / physical-business accounting | **App Store Review Flag**: Ensure subscription/invoice flows for Filial Particular comply with Apple/Google billing guidelines (external B2B SaaS vs digital IAP) |
| WhatsApp Bot (`server/src/services/whatsappService.js`) | Stays on `server/` | Native app triggers endpoints via REST API |

## 3. Screen Worklist (Strangler Fig Plan)

### `nativize-now` (High-value mobile screens — redesign with `@expo/ui` + `expo-router`)
- [ ] **Expo Shell & Auth (`/login`, `/register`, `/forgot`)** — Scaffold `mobile/` with `create-expo-app`, `expo-router`, `expo-secure-store`, and native login/session flow.
- [ ] **Dashboard Principal (`/dashboard`)** — NativeTabs root, KPI summary cards, branch badge, pull-to-refresh, quick actions.
- [ ] **Consulta de Produtos & Leitor QR Code (`/consulta-produtos`)** — Native `expo-camera` live QR/barcode scanner + haptic feedback + manual lookup.
- [ ] **Controle de Notas (`/controle-notas`)** — Native tabs (`Em Aguardo` / `Liberadas`), month filter, XML upload (`expo-document-picker`), DANFE preview/share (`expo-print` / `expo-sharing`), delete with mandatory reason + WhatsApp alert.
- [ ] **Gestão de Contas (`/contas`)** — Month reference bar, `Pendentes` / `Pagos` views, PIX QR payment sheet (`@expo/ui` BottomSheet), Admin `FATURAS` management.
- [ ] **Controle de Uniformes (`/uniformes`)** — Stock by branch/size, delivery/entry/discard sheets, protocol sequence & QR code scanning.
- [ ] **Combustível & Herbicidas (`/combustivel`)** — Tank levels (<=25% amber alert), refueling/maintenance/oil requisitions with QR code.
- [ ] **Atendimento & Chamados (`/chamados`)** — Native support ticket list & real-time chat.

### `port-as-is` (Day-one `'use dom'` webview shell — ship immediately, nativize only if needed)
- [ ] **Fluxo de Caixa (`/fluxo`)** — Charts/tables via `'use dom'` initially.
- [ ] **Simulador de Créditos (`/simulador`)** — Complex calculation tables via `'use dom'`.
- [ ] **Notas Fiscais (`/notas`)** — Legacy NF-e screen via `'use dom'`.
- [ ] **Ordens de Serviço (`/ordem-servico`)** — Form & list via `'use dom'`.
- [ ] **Gestão de Contratos (`/contratos`)** & **Contrato Internet (`/contrato-internet`)** — Admin forms via `'use dom'`.
- [ ] **Controle de Estoque (`/estoque`)** — Inventory table via `'use dom'`.
- [ ] **Venda / PDV (`/vendas`)** — POS screen via `'use dom'`.
- [ ] **Prevenção de Perdas (`/prevencao`)** — Occurrences & photo evidence (hybrid with `expo-image-picker`).

### `hybrid` (Native shell + web/rich sub-tree)
- [ ] **Central WhatsApp & Bot (`/whatsapp`)** — Native conversation list + message composer wired to `server/` Baileys API.
- [ ] **Assistente JSA (Chatbot)** — Native chat sheet with quick commands.

### `nativize-later` (Low mobile priority / Admin-heavy)
- [ ] **Administração de Usuários (`/admin/users`)** & **Logs (`/admin/logs`)**
- [ ] **Recursos Humanos (`/recursos-humanos`)**
- [ ] **Gestão de Agendamento (`/agendamento`)**
- [ ] **Salão de Beleza (`/salao-beleza`)**
