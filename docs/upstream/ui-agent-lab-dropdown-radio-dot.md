# Nota per UI Agent Lab: il pallino di `DropdownMenuRadioGroup` salta all'apertura

_18 dicembre 2026. Componente: `registry/ui-agent/ui/dropdown-menu.tsx` (item `dropdown-menu` del registry). Il nostro
`packages/ui/src/components/dropdown-menu.tsx` era identico al loro prima di questa correzione._

## Cosa si vede

Aprendo un menu con un gruppo di scelte (tema, lingua), il pallino della scelta attiva fa un piccolo salto poco dopo che
il menu si è aperto. Si nota di più quando il gruppo sta dentro un `DropdownMenuGroup` o più in basso nel menu.

## Perché

Il gruppo disegna il pallino come `::after` in `position: absolute`, ancorato (`anchor()`) all'indicatore della riga
scelta, con una transizione su `top` e `left` per farlo scorrere da una scelta all'altra. Il gruppo però non è
posizionato, quindi il blocco contenitore del `::after` è il primo antenato posizionato o trasformato:

1. mentre il menu si apre, le righe del popup salgono di 8px con `translate` (`popupRows`): il blocco contenitore è la
   riga che sale;
2. quando la riga arriva, il `translate` torna a `none` e il blocco contenitore diventa il popup.

Il `top` calcolato cambia quindi da un riquadro all'altro (nel nostro menu utente da 106px a 242px; nella demo "Sort
the archive" di 8px), la transizione lo anima come uno scorrimento con l'overshoot di `ease-glide`, e a 700ms
`kit-settle` rende visibile il pallino mentre è ancora in volo: nel nostro caso 7px fuori posto, poi rientra. Misurato
fotogramma per fotogramma in Chromium; nella loro demo il cambio c'è (37,95px → 45,95px) ma finisce di solito prima dei
700ms, per questo lì si vede poco.

## Correzione proposta

Rendere il gruppo il blocco contenitore del pallino, sempre: `relative` sul `MenuRadioGroup`. Pallino e indicatore
si muovono insieme con la riga, il `top` non cambia più all'apertura e il passaggio dal pallino della riga a quello del
gruppo avviene nello stesso punto. A riposo il menu è identico al pixel (verificato a 1440 e 390, chiaro e scuro).
Patch: [`ui-agent-lab-dropdown-radio-dot.patch`](./ui-agent-lab-dropdown-radio-dot.patch).

## Non è loro: il tema che salta

Scegliendo chiaro, scuro o sistema il pallino non scorre ma salta. Questo dipende dall'app: `next-themes` con
`disableTransitionOnChange` spegne tutte le transizioni (`*::after` compreso) nello stesso frame in cui il pallino si
sposta. Da noi lo risolve `useThemeChoice` (`apps/web/components/theme-provider.tsx`): il gruppo mostra subito la
scelta, e il tema cambia quando lo scorrimento è finito. Può valere la pena di dirlo nella documentazione del kit,
perché ogni app shadcn ha `disableTransitionOnChange` di serie.
