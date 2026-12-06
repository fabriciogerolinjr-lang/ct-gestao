# Integração do módulo de avaliações

## Estado do módulo
O módulo foi criado como componente React independente em:
- `apps/web/src/features/assessments/StudentAssessments.tsx`
- `apps/web/src/features/assessments/student-assessments.css`
- Cálculos em `apps/web/src/lib/jacksonPollock.ts`
- Migração em `supabase/migrations/20261206143000_student_physical_assessments_jp7_v1.sql`

## Contrato de integração
O componente `StudentAssessments` recebe:
- `supabase`: cliente Supabase autenticado.
- `organizationId`: organização ativa do usuário.
- `professorId`: ID do registro do professor em `professor_settings`.
- `userId`: UUID do usuário autenticado.
- `students`: alunos autorizados para o professor, com id, full_name e birth_date opcional.
- `onBack`: callback opcional para retornar à área de Professores.

A navegação do perfil professor deve abrir este componente na opção **Avaliações**. A lista de alunos deve ser consultada sob sessão autenticada; RLS é a proteção definitiva e não confiar apenas na filtragem do frontend.

## Experiência para o aluno
O professor pode gerar um relatório de impressão/compartilhamento com linguagem simples, explicações dos indicadores e resultados registrados. O relatório é gerado a partir da avaliação selecionada, sem conceder acesso ao banco ou ao histórico do professor ao aluno.

Acesso direto do aluno por login/portal não foi habilitado nesta etapa. Para isso, será necessário criar política RLS e fluxo de autenticação específicos para perfil student, consentimento/visibilidade por avaliação e controles de compartilhamento. Não tornar avaliações públicas nem criar links abertos.

## Antes de produção
- Confirmar que o app principal monta o componente na navegação do professor.
- Instalar/verificar dependências do frontend e executar build e testes TypeScript.
- Testar com contas de teste de dois professores e um administrador.
- Confirmar bloqueio de acesso cruzado entre professores.
- Validar cálculo JP7 com casos de referência independentes e revisão técnica do protocolo antes do uso operacional.
- Testar impressão/PDF em iPhone e desktop.
- Definir base legal, aviso de privacidade, retenção e acesso aos dados corporais antes de inserir dados reais.
- A interface usa CSS próprio e pode precisar de ajuste fino quando integrada ao shell global aprovado.
