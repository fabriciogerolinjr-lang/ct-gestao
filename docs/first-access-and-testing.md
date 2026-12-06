# Primeiro acesso e testes do CT Gestão

## Estado atual
O frontend React/Vite já possui uma tela inicial de login com e-mail e senha, recuperação de senha, restauração de sessão e leitura do vínculo de organização. O acesso é restrito: não existe cadastro público. A tela de avaliações só é oferecida a perfis owner, admin e professor.

## Criar o primeiro usuário proprietário
O projeto Supabase ainda não possui usuários Auth nem vínculos em `organization_memberships`. Para criar o primeiro acesso, use o convite do Supabase Dashboard — não crie um cadastro público e não compartilhe senha por mensagem.

1. Abra o projeto CT Gestão no Supabase Dashboard.
2. Vá a Authentication → Users e escolha **Invite user**.
3. Informe o e-mail do proprietário e envie o convite.
4. Abra o e-mail, aceite o convite e defina uma senha.
5. Em Authentication → Users, copie o UUID desse usuário.
6. No SQL Editor, execute o SQL abaixo, substituindo apenas `<AUTH_USER_UUID>` pelo UUID copiado. A organização CT já existe e o SQL usa seu slug fixo. Não rode se o usuário já tiver um vínculo ativo.

```sql
insert into public.profiles (user_id, full_name)
values ('<AUTH_USER_UUID>'::uuid, 'Fabrício Gerolin')
on conflict (user_id) do update set full_name = excluded.full_name;

insert into public.organization_memberships (organization_id, user_id, role, status)
select id, '<AUTH_USER_UUID>'::uuid, 'owner', 'active'
from public.organizations
where slug = 'ct-personal-pilates'
and not exists (
  select 1 from public.organization_memberships m
  where m.organization_id = organizations.id
    and m.user_id = '<AUTH_USER_UUID>'::uuid
);
```

**Importante:** nunca coloque a chave `service_role` no navegador, no GitHub ou neste repositório. O SQL Editor do Dashboard executa a associação com privilégios administrativos; a aplicação usa somente a chave publishable.

## Configurar URLs de autenticação
Em Authentication → URL Configuration:
- Site URL: URL do endereço de prévia/produção quando houver hospedagem.
- Redirect URLs: inclua o mesmo endereço e o endereço local de desenvolvimento que for usar.
- Mantenha confirmação de e-mail habilitada para o acesso por convite.

## Configurar o frontend
Copie `.env.example` para `.env.local` no ambiente de execução. A URL e a publishable key já correspondem ao projeto CT Gestão; a chave publishable pode estar no cliente. Nunca adicione uma chave secreta/service_role.

## Roteiro de validação
1. Abrir a tela de login.
2. Entrar com o e-mail e senha definidos ao aceitar o convite.
3. Confirmar que a organização aparece como CT Personal e Pilates e o perfil como Proprietário.
4. Atualizar a tela e confirmar que a sessão permanece ativa.
5. Sair e confirmar retorno à tela de login.
6. Testar recuperação de senha.
7. Testar usuário sem vínculo ativo: deve ver a mensagem de acesso não vinculado, sem acessar módulos.
8. Criar depois contas separadas de professor e administrador para validar RLS e isolamento entre perfis.
9. Só então testar avaliações com alunos de teste, nunca com dados reais de saúde antes da revisão de privacidade e cálculo.

## Limitações desta prévia
- Ainda não há endereço público de hospedagem nem publicação aprovada.
- A aplicação ainda não tem o fluxo de convite administrativo dentro do próprio painel.
- O módulo de avaliações é inicial; edição de avaliação existente, sincronização completa e teste de impressão em iPhone ainda precisam ser verificados.
- O build automatizado do GitHub Actions está configurado e deve ser conferido após cada atualização.
