# Procedimento de incidentes de segurança

Base: LGPD art. 48 e Resolução CD/ANPD nº 15/2024. Comunicar a ANPD e os titulares em até **3 dias úteis** a partir do conhecimento de um incidente que possa causar risco ou dano relevante.

- Responsável por conduzir: **[A PREENCHER: nome]**
- Contato para avisos de incidente: **[A PREENCHER: e-mail]**

## O que conta como incidente

Qualquer acesso, perda, alteração ou divulgação não autorizada de dados pessoais. Exemplos no Evolumo:

- vazamento ou acesso indevido ao servidor FAL (licenças, e-mails, inscrições de notificação, dados da LUA, cópia da sincronização);
- chave de acesso da LUA (`X-FAL-App`) exposta ou usada por outra pessoa;
- conta do GitHub, da Alwaysdata, da Anthropic ou da plataforma de venda invadida;
- código malicioso publicado no app (GitHub Pages).

## Passo a passo

1. **Conter**: trocar chaves e senhas afetadas, revogar acessos, tirar do ar o que estiver vazando.
2. **Registrar** na tabela abaixo: data e hora em que soube, o que aconteceu, quais dados, quantas pessoas, o que foi feito.
3. **Avaliar o risco**: há dados sensíveis (sono e energia podem ser dados de saúde), dados financeiros ou muitas pessoas? Se sim, o risco tende a ser relevante.
4. **Comunicar** em até 3 dias úteis, se o risco for relevante:
   - ANPD: formulário de comunicação de incidente no site gov.br/anpd;
   - titulares: e-mail da compra e aviso dentro do app, em linguagem simples, dizendo o que aconteceu, quais dados, riscos e o que a pessoa pode fazer.
5. **Guardar o registro** por pelo menos 5 anos, mesmo quando não houver comunicação (art. 10 da Resolução 15/2024).

## O que existe hoje para detectar

- No app: nenhuma detecção automática. O app não envia registros de erro para lugar nenhum.
- No servidor FAL: **[A PREENCHER]** (o código do servidor não está neste repositório; não foi verificado se há registro de acessos e alertas).

O app **não** envia avisos automáticos de incidente. A comunicação é manual, seguindo este procedimento.

## Registro de incidentes

| Data em que soube | O que aconteceu | Dados e pessoas afetadas | Risco relevante? | Comunicado à ANPD e titulares em | Medidas |
| --- | --- | --- | --- | --- | --- |
| | | | | | |
