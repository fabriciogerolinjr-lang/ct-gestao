# Avaliações de alunos pelos professores

## Objetivo
Permitir que professores registrem e acompanhem avaliações dos alunos sob sua responsabilidade, diretamente pela área de Professores do CT Gestão.

## Experiência e navegação
- A área de Professores deve incluir a opção **Avaliações**.
- A identidade visual é a identidade CT aprovada: fundo azul-marinho, azul vivo como destaque, detalhes discretos em roxo, logotipo oficial, cartões com relevo e componentes mobile-first.
- A experiência deve funcionar bem em celulares e manter os mesmos padrões de cabeçalho, voltar, atualizar, carregamento, sucesso e erro definidos em `docs/design-system-mobile.md`.
- A aprovação da identidade visual não significa aprovação automática de telas ou layouts novos. Qualquer nova tela ou proposta visual deve ser apresentada ao proprietário antes de ser aplicada/publicada.

## Permissões
- Professor: pode listar os alunos vinculados à sua responsabilidade e criar, consultar e atualizar avaliações desses alunos.
- Professor: não pode consultar avaliações de alunos de outros professores, salvo vínculo/autorização explícita definido pela administração.
- Owner/admin: pode consultar avaliações de todos os alunos da organização e administrar os registros.
- Outros perfis: sem acesso por padrão, até que uma regra de negócio seja aprovada.
- Toda consulta e gravação deve respeitar o isolamento por organização (tenant) e as políticas RLS do Supabase. A autorização deve ser validada no banco, não apenas escondendo itens na interface.

## Conteúdo inicial da avaliação
O formulário deve permitir:
- Aluno e professor responsável (preenchidos a partir do vínculo autenticado, sem permitir atribuição indevida).
- Data da avaliação.
- Objetivo ou foco da avaliação.
- Observações e percepção geral do professor.
- Pontos positivos/evolução observada.
- Dificuldades ou pontos que precisam de atenção.
- Recomendações e próximos passos.
- Data sugerida para reavaliação (opcional).

Os campos devem aceitar texto claro, preservar o que foi digitado em caso de erro e oferecer salvamento com confirmação explícita. O formulário deve ser simples e adequado ao uso em celular.

## Histórico e acompanhamento
- Exibir avaliações anteriores em ordem cronológica, com data e autor.
- Permitir abrir uma avaliação para consulta.
- Atualizações devem manter autoria e data de alteração; considerar trilha de auditoria.
- Não sobrescrever silenciosamente avaliações anteriores. O histórico deve permitir identificar alterações.

## Privacidade e segurança
- Avaliações são dados internos da organização e devem ser protegidas por RLS.
- Professores acessam somente alunos sob sua responsabilidade.
- Não armazenar dados clínicos sensíveis nessa avaliação geral. Se futuramente houver avaliação física/saúde, definir campos, finalidade, consentimento, retenção e permissões específicas antes de implementar.
- Registrar eventos relevantes em auditoria.

## Critérios de aceite
1. A opção Avaliações aparece na área do professor.
2. O professor consegue selecionar somente alunos autorizados.
3. O professor consegue criar e consultar avaliações desses alunos.
4. Um professor não consegue acessar avaliações de alunos de outro professor alterando URL ou chamada de API.
5. Owner/admin consegue consultar as avaliações da organização.
6. O formulário é responsivo e segue o padrão visual global do CT.
7. Estados de salvamento, sucesso e erro são claros; erros não apagam o conteúdo digitado.
8. As políticas de banco garantem isolamento por organização e por vínculo professor-aluno.
