# CT Gestão

Aplicativo de gestão do CT Personal e Pilates, com experiência mobile-first, React, TypeScript, Vite e Supabase.

## Diretriz obrigatória de produto e interface

O CT Gestão é um aplicativo de celular antes de ser um painel web. Todas as novas telas e módulos devem obedecer ao documento [Sistema visual e experiência mobile](docs/design-system-mobile.md).

- Identidade visual única em todos os perfis e módulos.
- Navegação consistente, com voltar e atualizar nas telas internas.
- Sair da conta disponível na tela inicial.
- Layout otimizado para iPhone Pro Max e telas entre 6,5 e 6,9 polegadas.
- Botões táteis com profundidade visual, estados de carregamento e confirmação de sucesso.
- Componentes compartilhados para impedir diferenças entre módulos futuros.

## Stack

- React + TypeScript + Vite
- Supabase Auth + PostgreSQL + RLS
- PWA como primeira entrega; Capacitor para Android/iOS em etapa posterior.

## Segurança

Nunca colocar a chave `service_role` no frontend. Não liberar cadastros públicos sem fluxo seguro de convite e autorização. Antes de inserir dados reais, validar autenticação, RLS, isolamento entre organizações e permissões de cada perfil.
