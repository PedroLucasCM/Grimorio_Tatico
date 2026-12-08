# Grimório Tático

Ficha digital e ferramenta de combate não oficial para o sistema de RPG Ecos de Gaia. O projeto permite organizar personagens e apoiar encontros de RPG.

## Funcionalidades

- Criar, editar, duplicar, pesquisar e organizar fichas de personagens.
- Consultar catálogos de habilidades, armas e consumíveis.
- Preparar e acompanhar combates, incluindo condições e efeitos.
- Rolar dados e acompanhar eventos da sessão.
- Salvar dados neste navegador e importar/exportar backups em JSON.
- Entrar em contas Supabase; o Mestre pode gerenciar membros da campanha.
- O Mestre pode atribuir cada ficha a um perfil.
- Cards compartilhados mostram aos jogadores o dono das fichas do tipo Jogador.
- O Mestre pode enviar e trocar uma imagem de mapa compartilhada com os membros da campanha.
- O Mestre pode importar dados JSON do Azgaar para pesquisar cidades, reinos, rios e rotas sobre a imagem do mapa; os jogadores veem os pontos das cidades, rios e rotas sem as ferramentas de pesquisa.
- Mestre e jogadores podem usar Ctrl + clique esquerdo em duas cidades para destacar a menor rota pela rede de rotas do mapa.

As contas, campanhas e membros usam Supabase. As fichas e o combate ainda ficam no armazenamento local deste navegador; por enquanto, não são sincronizados entre dispositivos.

## Conexão Supabase

1. Copie `.env.example` para `.env.local` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` com os valores do projeto Supabase.
2. Reinicie o Vite depois de salvar o arquivo de ambiente.
3. Execute [supabase/schema.sql](./supabase/schema.sql) uma vez no SQL Editor do projeto.
   Para projetos que já executaram o schema, execute as migrações pendentes em ordem: [cards compartilhados](./supabase/migrations/20261203103800_shared_character_cards.sql), [proprietário público das fichas de jogador](./supabase/migrations/20261203145600_shared_character_card_owner.sql), [mapas de campanha](./supabase/migrations/20261207180000_campaign_maps.sql), [suporte a SVG nos mapas](./supabase/migrations/20261207210000_campaign_map_svg.sql), [dados de mapa Azgaar](./supabase/migrations/20261207220000_azgaar_map_data.sql), [acesso aos dados só pelo Mestre](./supabase/migrations/20261207230000_master_only_azgaar_data.sql), [marcadores de cidades para os jogadores](./supabase/migrations/20261207240000_shared_city_markers.sql) e [camadas públicas de rios e rotas](./supabase/migrations/20261208140000_shared_map_layers.sql) no SQL Editor. Depois de aplicar, o Mestre deve importar novamente o JSON do Azgaar para publicar os rios e as rotas.
4. Entre no Supabase CLI, vincule este repositório ao projeto e implante a função usada para criar/editar contas de jogadores:

   ```powershell
   npx supabase login
   npx supabase link --project-ref SEU_PROJECT_REF
   npx supabase functions deploy manage-campaign-member
   ```

   O arquivo `supabase/config.toml` já configura a verificação de JWT para essa função.

O primeiro usuário pode criar uma conta no Grimório e então criar a campanha; ele se torna o Mestre dessa campanha. O Mestre pode criar contas de jogadores em Configurações. O arquivo `.env.local` é ignorado pelo Git; nunca coloque a chave `service_role` no frontend.

As fichas e o combate ainda não foram migrados para o Supabase. Até essa etapa, entrar na mesma conta em outro dispositivo não sincroniza os dados locais.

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
