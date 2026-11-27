# Grimório Tático

Ficha digital e ferramenta de combate não oficial para o sistema de RPG Ecos de Gaia. O projeto permite organizar personagens e apoiar encontros de RPG.

## Funcionalidades

- Criar, editar, duplicar, pesquisar e organizar fichas de personagens.
- Consultar catálogos de habilidades, armas e consumíveis.
- Preparar e acompanhar combates, incluindo condições e efeitos.
- Rolar dados e acompanhar eventos da sessão.
- Salvar dados neste navegador e importar/exportar backups em JSON.

Os dados ficam no armazenamento local do navegador; não são sincronizados entre dispositivos. Exporte um backup para preservar ou transferir suas fichas.

## Requisitos

- Node.js 20 ou superior
- npm

## Desenvolvimento

Instale as dependências e inicie o servidor local:

```bash
npm ci
npm run dev
```

O Vite informará o endereço local para abrir no navegador.

## Build de produção

```bash
npm run build
npm run preview
```

O build é gerado em `dist/`, que não é versionado. Para atualizar os catálogos derivados dos presets e regras do projeto, execute:

```bash
npm run sync:catalogs
```

## Estrutura do projeto

- `src/`: implementação React ativa, carregada por `src/main.jsx`.
- `data/` e `public/data/`: catálogos de dados.
- `scripts/`: scripts de manutenção dos catálogos.
- `js/` e `vanilla-backup/`: implementação anterior mantida como referência histórica; não é a entrada usada pelo app atual.

## Dependências externas

A página carrega Tailwind CSS, fontes e ícones por CDNs. Esses recursos visuais precisam de conexão com a internet; sem ela, o aplicativo pode aparecer sem parte dos estilos, fontes ou ícones.

## Licença e créditos

O código original deste projeto está licenciado sob Apache-2.0; consulte [LICENSE](./LICENSE) e [NOTICE](./NOTICE). Essa licença não concede direitos sobre regras, nomes, imagens, dados de catálogo ou outros materiais de terceiros, que permanecem sujeitos aos respectivos direitos e termos.

Este é um projeto não oficial e não afiliado aos criadores ou titulares dos direitos de Ecos de Gaia. Verifique as permissões aplicáveis antes de reutilizar materiais relacionados ao sistema.
