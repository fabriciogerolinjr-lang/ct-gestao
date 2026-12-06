# Avaliações físicas completas de alunos

## Objetivo
Disponibilizar, dentro da área de Professores, um módulo completo para avaliação física e funcional dos alunos vinculados ao professor. A avaliação qualitativa será mantida como parte do relatório, mas não substituirá os dados antropométricos, de composição corporal e os testes físicos.

## Experiência e identidade visual
- A área de Professores deve incluir a opção **Avaliações**.
- Manter a identidade CT aprovada: fundo azul-marinho, azul vivo como destaque, detalhes discretos em roxo, logotipo oficial, cartões com relevo e componentes mobile-first.
- A experiência deve funcionar em celulares e manter os padrões globais de navegação, voltar, atualizar, carregamento, sucesso e erro.
- A aprovação da identidade visual global não aprova automaticamente cada nova tela. Apresentar novos layouts ao proprietário antes de aplicá-los/publicá-los.

## Permissões
- Professor: pode listar alunos sob sua responsabilidade e criar, consultar e atualizar avaliações desses alunos.
- Professor não pode acessar avaliações de alunos de outro professor sem vínculo/autorização explícita.
- Owner/admin: pode consultar avaliações da organização e administrar os registros.
- Outros perfis: sem acesso por padrão até definição de regra.
- Isolamento por organização e autorização por vínculo devem ser garantidos no banco com RLS; não basta ocultar informações na interface.

## Estrutura da avaliação

### 1. Identificação e contexto
- Aluno e professor responsável, vinculados automaticamente à sessão autenticada.
- Data e hora da avaliação.
- Tipo: avaliação inicial, reavaliação ou avaliação específica.
- Objetivo do aluno e foco do período.
- Histórico de atividade física e experiência de treino, quando pertinente.
- Campo para observações e contexto informado pelo aluno.

### 2. Dados antropométricos e medidas
Registrar valor, unidade, data e, quando aplicável, lado direito/esquerdo:
- Peso corporal (kg).
- Estatura (cm ou m).
- IMC calculado automaticamente a partir de peso e estatura, identificado como indicador de triagem e não como avaliação isolada da composição corporal.
- Circunferências: pescoço, tórax, cintura, abdômen, quadril, braço relaxado, braço contraído, antebraço, coxa e panturrilha.
- Dobras cutâneas em milímetros, com protocolo identificado. O protocolo padrão de composição corporal será **Jackson & Pollock — 7 dobras cutâneas**.
- Campos adicionais de medidas configuráveis pela organização, sem alterar avaliações já salvas.

### 3. Composição corporal — Jackson & Pollock 7 dobras
O sistema deve oferecer Jackson & Pollock de 7 dobras como protocolo padrão para estimar densidade corporal e percentual de gordura.

**Pontos anatômicos (todos em mm):**
1. Peitoral (tórax/peito).
2. Axilar média.
3. Tríceps.
4. Subescapular.
5. Abdômen.
6. Supra-ilíaca.
7. Coxa.

**Dados necessários:** sexo utilizado pela equação, idade em anos completos na data da avaliação e soma das sete dobras em milímetros. O formulário deve armazenar cada dobra individualmente, calcular e exibir a soma automaticamente e validar que as sete medidas foram preenchidas antes de calcular.

**Equações de densidade corporal:**
- Homens: Densidade = 1,112 − (0,00043499 × soma7) + (0,00000055 × soma7²) − (0,00028826 × idade).
- Mulheres: Densidade = 1,097 − (0,00046971 × soma7) + (0,00000056 × soma7²) − (0,00012828 × idade).

Converter densidade corporal em percentual de gordura pela equação de Siri:
- Percentual de gordura = (495 ÷ densidade corporal) − 450.

O sistema deve mostrar a soma das dobras, densidade estimada, percentual de gordura estimado, massa gorda (kg) e massa livre de gordura (kg), quando houver peso informado. Identificar claramente o resultado como estimativa derivada do protocolo, não como medição direta.

**Regras de implementação e transparência:**
- Registrar versão/nome da equação, protocolo, sexo informado para seleção da equação, idade na data da avaliação, valores das sete dobras, soma, densidade calculada, equação de conversão e resultado final.
- Não calcular se faltar qualquer dobra, idade, sexo para seleção da equação ou se houver valores inválidos.
- Não substituir silenciosamente uma equação ou protocolo. Resultados antigos devem preservar os valores e a versão do cálculo usados na época.
- Permitir que o profissional registre outro método, mas identificá-lo separadamente; não misturar nem comparar diretamente métodos diferentes como se fossem equivalentes.
- Disponibilizar campo para observações sobre técnica, adipômetro, avaliador e condições da coleta.
- A escolha da equação deve ser transparente ao profissional; não inferir sexo nem selecionar equação automaticamente com base em nome ou aparência.

### 4. Outros indicadores de composição corporal
- Percentual de gordura corporal por outros métodos, quando selecionados.
- Massa gorda (kg).
- Massa livre de gordura/massa magra (kg).
- Massa muscular, quando o método utilizado fornecer essa estimativa.
- Água corporal e outros indicadores apenas quando disponíveis no equipamento/método.
- Método de avaliação obrigatório: Jackson & Pollock 7 dobras, bioimpedância, outro protocolo de dobras, equipamento ou método identificado.
- Registrar equipamento, protocolo, data e condições relevantes da medição quando disponíveis.
- Identificar claramente valores estimados e o método de obtenção; não misturar resultados de métodos diferentes como se fossem diretamente equivalentes.
- Permitir inserir manualmente os resultados de equipamentos externos, sem presumir integração automática.

### 5. Testes físicos e funcionais
Permitir registrar testes por categoria, com nome, protocolo, resultado, unidade, observações e data. Categorias iniciais:
- Força: testes de força máxima ou submáxima e dinamometria, quando disponíveis.
- Resistência muscular: por exemplo, repetições em tempo ou protocolo padronizado escolhido pelo profissional.
- Flexibilidade: testes como sentar-e-alcançar ou outros protocolos adotados.
- Mobilidade: amplitude de movimento e testes funcionais selecionados pelo profissional.
- Equilíbrio: testes estáticos ou dinâmicos.
- Capacidade cardiorrespiratória: testes de campo ou protocolos submáximos apropriados.
- Testes funcionais: agachamento, apoio unipodal, padrões básicos de movimento e outros selecionados pelo profissional.

Os testes devem ser configuráveis, sem impor um protocolo universal. Para cada resultado, armazenar o protocolo/variante, unidade, condições e observações suficientes para permitir comparação justa em reavaliações. Não atribuir diagnóstico médico nem prescrever classificação clínica automática.

### 6. Avaliação postural e observação funcional
- Observações posturais e de movimento.
- Mobilidade, limitações percebidas, assimetrias e compensações observadas.
- Campo de dor/desconforto relatado pelo aluno, se necessário, com descrição contextual e sem inferir diagnóstico.
- Fotos ou anexos somente se a organização habilitar esse recurso, houver finalidade clara e consentimento apropriado; controlar acesso e retenção.

### 7. Análise qualitativa e plano de ação
- Pontos positivos e evolução observada.
- Dificuldades e pontos de atenção.
- Recomendações do professor.
- Objetivos e metas para o próximo período.
- Data sugerida para reavaliação.
- Observações adicionais.

## Histórico, comparações e relatórios
- Exibir avaliações em ordem cronológica e permitir consultar cada avaliação completa.
- Comparar avaliações lado a lado, mostrando variação absoluta e percentual quando o cálculo fizer sentido.
- Gráficos de evolução para peso, circunferências, soma das sete dobras, percentual de gordura estimado pelo Jackson & Pollock e resultados dos testes, respeitando unidades e protocolos.
- Alertar quando protocolos, equações ou métodos forem diferentes e a comparação direta não for adequada.
- Gerar relatório imprimível/compartilhável com dados selecionados pelo profissional e controle de acesso.
- Preservar autoria, data de criação e atualização e histórico de alterações; não sobrescrever silenciosamente avaliações anteriores.

## Formulário e usabilidade mobile
- Organizar o formulário em etapas/seções curtas: Identificação, Medidas, Jackson & Pollock 7 dobras, Outros métodos, Testes, Observações e Resumo.
- Permitir salvar rascunho e continuar depois.
- Campos numéricos com unidades visíveis, validação e teclado numérico em celular.
- Permitir adicionar/remover testes e medidas configuráveis.
- Preservar os dados digitados em caso de erro de rede ou validação.
- Mostrar estado contextual de processamento, confirmação de salvamento e mensagem de erro clara.
- Não exigir que o professor preencha todos os testes em toda avaliação; permitir campos não aplicáveis/vazios sem inventar resultados.

## Privacidade e segurança
- Medidas corporais, composição corporal, observações sobre dor e anexos podem constituir dados pessoais e, dependendo do conteúdo, dados pessoais sensíveis. Definir finalidade, base legal, transparência ao aluno, retenção e controles de acesso antes da entrada em produção.
- Restringir dados ao professor autorizado e aos administradores que necessitem deles para a finalidade da organização.
- Aplicar RLS por organização e por vínculo professor-aluno, inclusive para anexos/arquivos.
- Registrar consultas administrativas e alterações relevantes em auditoria, sem copiar desnecessariamente dados sensíveis para logs.
- Não usar dados de alunos reais em testes ou demonstrações.
- Não apresentar o módulo como ferramenta de diagnóstico ou substituto de avaliação médica.

## Critérios de aceite
1. A opção Avaliações está disponível na área de Professores.
2. Professor consegue selecionar somente alunos autorizados.
3. É possível criar avaliação inicial e reavaliações completas com medidas, Jackson & Pollock 7 dobras, composição corporal, testes físicos e seção qualitativa.
4. O cálculo de Jackson & Pollock utiliza as sete dobras, idade e equação correspondente selecionada de forma explícita, com conversão de Siri e apresentação transparente dos resultados.
5. Métodos, unidades, protocolos e versão das equações ficam registrados junto aos resultados.
6. Professor consegue consultar histórico e comparar resultados de forma contextualizada.
7. Rascunhos e dados digitados são preservados em erros e interrupções recuperáveis.
8. Um professor não consegue acessar dados de outro professor alterando URL ou chamada de API.
9. Owner/admin consegue consultar dados conforme permissões e finalidade.
10. RLS, isolamento por organização e acesso a anexos são testados antes de usar dados reais.
11. O formulário é responsivo e segue a identidade visual CT aprovada.


## Evolução futura do módulo
- Esta é a primeira versão do escopo, não uma lista fechada de funcionalidades.
- A arquitetura deve permitir acrescentar novos campos, medidas, protocolos, testes, relatórios e seções sem reconstruir o módulo inteiro.
- Medidas e testes configuráveis devem usar definições versionadas por organização, preservando os dados e a interpretação das avaliações antigas.
- Novos protocolos e equações devem ser adicionados como versões identificadas, sem recalcular ou alterar automaticamente resultados históricos.
- Cada nova funcionalidade futura deve passar por definição de requisitos, validação de segurança e apresentação visual ao proprietário antes de ser aplicada/publicada.
- Não presumir nem implementar agora funcionalidades futuras que ainda não foram solicitadas; manter o módulo preparado para expansão.
