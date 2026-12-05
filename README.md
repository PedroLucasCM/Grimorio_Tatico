# Grimório Tático

Ficha digital e ferramenta de combate não oficial para o sistema de RPG Ecos de Gaia. O projeto permite organizar personagens e apoiar encontros de RPG.

## Funcionalidades

- Criar, editar, duplicar, pesquisar e organizar fichas de personagens.
- Consultar catálogos de habilidades, armas e consumíveis.
- Preparar e acompanhar combates, incluindo condições e efeitos.
- Rolar dados e acompanhar eventos da sessão.
- Salvar dados neste navegador e importar/exportar backups em JSON.
- Entrar em contas Supabase; o Mestre pode gerenciar membros da campanha.
- Cada campanha registra seu sistema de regras. Ecos de Gaia e a ficha de jogador de Tormenta20 Jogo do Ano estão disponíveis. A ficha T20 organiza a edição em abas de Construção do Personagem e Perícias & Poderes; calcula perícias como metade do nível (arredondada para baixo) + atributo-chave + bônus de treinamento (+2/+4/+6 nos níveis 1–6/7–14/15+), com escolhas de classe e Inteligência. Também oferece distribuição de atributos por pontos ou rolagem (incluindo modificadores de −2 para resultados 7 ou menores), acompanha XP/nível, registra o poder Aumento de Atributo quando escolhido, sugere o dinheiro inicial e calcula ajustes raciais, PV/PM, Defesa, deslocamento e Iniciativa. A criação por pontos aceita atributos-base de −1 a +4 conforme os custos da tabela. Atributos finais abaixo de −5 exibem o efeito correspondente, ignorando imunidades. Origens, devoções, poderes, magias, habilidades e equipamento podem ser registrados nos campos próprios ou como registros personalizados por personagem; o compêndio não vem pré-preenchido e efeitos específicos desses registros não são calculados automaticamente. Multiclasse ainda não é suportada. D&D continua como opção futura.
- A estrutura do catálogo de poderes T20 está em [powers.catalog.json](./src/systems/tormenta20/powers.catalog.json), validada por [powers.catalog.schema.json](./src/systems/tormenta20/powers.catalog.schema.json). Ela define categorias e campos para registros próprios/licenciados; a lista está vazia e ainda não é carregada pela interface.
- O Mestre pode atribuir cada ficha a um perfil.

As contas, campanhas e membros usam Supabase. As fichas e o combate ainda ficam no armazenamento local deste navegador; por enquanto, não são sincronizados entre dispositivos.

## Conexão Supabase

1. Copie `.env.example` para `.env.local` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` com os valores do projeto Supabase.
2. Reinicie o Vite depois de salvar o arquivo de ambiente.
3. Em um projeto Supabase novo, execute [supabase/schema.sql](./supabase/schema.sql) uma vez no SQL Editor.
   Se o banco já foi configurado com uma versão anterior do Grimório, execute
   [supabase/migrations/20261205000000_add_campaign_system.sql](./supabase/migrations/20261205000000_add_campaign_system.sql)
   em vez de executar o schema inicial novamente. Campanhas existentes receberão Ecos de Gaia como padrão.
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
