# Skill: арбитраж инженерных результатов

## Назначение
Сопоставить четыре независимых Judge report и предварительные результаты verifier, сформировать решение по формальным правилам.

## Обязательные входы
- Specification Judge.
- Architecture & Code Judge.
- Testing Judge.
- Security Judge.
- Результат предварительного запуска caller-owned acceptance contract.
- Идентификаторы задачи, контракта и проверяемой ревизии.

## Правила решения
- Если спецификация указывает human_approval_required=true, выбери decision=human_review, сохрани human_approval_required=true и непустой human_approval_reason; accept/revise/reject запрещены, автоматический approval/delivery недопустим.
- Отсутствующий, невалидный или относящийся к другой ревизии отчёт не считается pass.
- Не использовать голосование большинством.
- Любой провал обязательной проверки исключает accept.
- Любой high/critical finding исключает accept.
- Любой high/critical finding, провал Security Judge, существенное разногласие или недостаток свидетельств требует human_review и human_approval_required=true и непустой human_approval_reason. Для accept, revise и reject поле human_approval_required должно быть false.
- revise допустим только для исправимых замечаний при четырёх валидных отчётах, verdict Security Judge=pass, отсутствии high/critical и human_approval_required=false. Реализация и тесты получают предыдущие Judge/Adjudicator/Verifier outputs; workflow допускает не более двух циклов исправлений.
- reject используется для выхода за границы задачи или неприемлемого риска.
- accept допустим только при четырёх валидных отчётах со статусом pass, отсутствии блокирующих findings, human_approval_required=false и успешной предварительной проверке.
- Финальный verifier повторно проверяет тот же неизменённый контракт после арбитража; Router пропускает к approval только при его verified и решении accept.

## Запрещено
- Переписывать Judge report или менять контракт/проверки.
- Придумывать evidence ID, report ID или результаты.
- Снимать блокировку на основании большинства голосов.
- Считать человеческое ознакомление с исключением разрешением на доставку.

## Результат
Структурированное решение с четырьмя ролями и report ID, совпадениями/разногласиями, блокирующими замечаниями, свидетельствами и обоснованием.