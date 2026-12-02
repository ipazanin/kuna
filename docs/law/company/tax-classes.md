---
checked: 2026-11-04
nn_through: 119/26
summary: The tax class each Company category carries, how Kuna counts it for the profit tax and VAT, the VAT treatments and buckets it allows, and the act and article behind it
---

# Tax classes

How Kuna counts a Company category for the profit tax (_porez na dobit_) and VAT of a Croatian d.o.o. Each category carries one class as one of its roles, in the categories tab's `roles` column. The class names the ruleset rules its figures come from, the VAT treatments and buckets it allows, and the heading below. The class list is `TAX_CLASSES` in `src/apps/company/packs/hr-doo/preset/domain/taxClasses.ts`. Law as researched on 4 November 2026, in the consolidated texts on zakon.hr, which were current through NN 119/26. No later issue was checked.

A class says how Kuna counts a category for its estimates. It does not say what a cost is. The accountant keeps the books, decides each booking and files the returns, as [Books and kontos](books-and-kontos.md) explains. Where Kuna's figures and the accountant's differ for a closed year, the accountant's figure wins.

The percentages are not copied here from the law alone. Each one is the value of a dated rule on Settings, Tax rules, and the spec checks that the table below says the same.

## Classes

`From` is the day the percentages are read from the ruleset. `CIT add-back` is the share of the cost Kuna adds back to the profit tax base, or for donations the part above the cap. `Input VAT back` is the share of the VAT inside a purchase that Kuna counts as a claim on the state, for each kind of VAT the class allows, and `none` where the class carries no VAT Kuna splits out. `Profit and loss line` is the line of the year's profit and loss a category of the class counts on in each bucket, where no konto line of the accountant names it, as under [Profit and loss lines](#profit-and-loss-lines). It is `none` for a class Kuna takes out of profit or replaces, such as revenue, which the invoices replace. A row with an owner share gets that share of the VAT back on its business share only, as under [Private share of a cost](#private-share-of-a-cost).

| Class                                     | CIT add-back        | Input VAT back | VAT treatments                                                                                      | Buckets              | Profit and loss line                                                       | From       |
| ----------------------------------------- | ------------------- | -------------- | --------------------------------------------------------------------------------------------------- | -------------------- | -------------------------------------------------------------------------- | ---------- |
| `revenue`                                 | 0%                  | none           | `none`                                                                                              | income               | none                                                                       | 2026-01-01 |
| `client-refund`                           | 0%                  | none           | `none`                                                                                              | income               | none                                                                       | 2026-01-01 |
| `grant`                                   | 0%                  | none           | `none`                                                                                              | income               | none                                                                       | 2026-01-01 |
| `other-income`                            | 0%                  | none           | `none`                                                                                              | income               | income: other-operating-income                                             | 2026-01-01 |
| `interest-income`                         | 0%                  | none           | `none`                                                                                              | income               | income: financial-income                                                   | 2026-01-01 |
| `deductible-cost`                         | 0%                  | 100%           | `deductible-25`, `deductible-13`, `deductible-5`, `reverse-charge`, `foreign-vat`, `none`           | operating, taxes     | operating: material-costs, taxes: other-costs                              | 2026-01-01 |
| `representation`                          | 50%                 | 0%             | `representation`                                                                                    | operating            | operating: material-costs                                                  | 2026-01-01 |
| `personal-transport`                      | 50%                 | 50%            | `car-50`, `foreign-vat`, `none`                                                                     | operating            | operating: material-costs                                                  | 2026-01-01 |
| `vehicle-insurance-interest-tax-and-fees` | 0%                  | none           | `none`                                                                                              | operating            | operating: other-costs                                                     | 2026-01-01 |
| `non-deductible`                          | 100%                | none           | `none`                                                                                              | operating, taxes     | operating: impairment-provisions-other, taxes: impairment-provisions-other | 2026-01-01 |
| `donation`                                | above 2% of revenue | none           | `none`                                                                                              | operating            | operating: impairment-provisions-other                                     | 2026-01-01 |
| `listed-sponsorship`                      | 0%                  | 100%           | `deductible-25`, `deductible-13`, `deductible-5`, `none`                                            | operating            | operating: material-costs                                                  | 2026-01-01 |
| `capital-purchase`                        | 0%                  | 100% or 50%    | `deductible-25`, `deductible-13`, `deductible-5`, `car-50`, `reverse-charge`, `foreign-vat`, `none` | operating            | operating: material-costs                                                  | 2026-01-01 |
| `corporate-income-tax`                    | 0%                  | none           | `none`                                                                                              | taxes                | none                                                                       | 2026-01-01 |
| `vat-settlement`                          | 0%                  | none           | `none`                                                                                              | operating, taxes     | none                                                                       | 2026-01-01 |
| `profit-distribution`                     | 0%                  | none           | `none`                                                                                              | owner-pay, taxes     | none                                                                       | 2026-01-01 |
| `salary`                                  | 0%                  | none           | `none`                                                                                              | owner-pay            | owner-pay: personnel-costs                                                 | 2026-01-01 |
| `tax-free:*`                              | 0%                  | none           | `none`                                                                                              | owner-pay            | owner-pay: other-costs                                                     | 2026-01-01 |
| `owner-rent`                              | 0%                  | none           | `none`                                                                                              | owner-pay            | owner-pay: material-costs                                                  | 2026-01-01 |
| `owner-benefit`                           | 0%                  | none           | `none`                                                                                              | owner-pay            | owner-pay: impairment-provisions-other                                     | 2026-01-01 |
| `owner-loan-out`                          | 0%                  | none           | `none`                                                                                              | owner-pay, financing | none                                                                       | 2026-01-01 |
| `owner-loan-repaid`                       | 0%                  | none           | `none`                                                                                              | owner-pay, financing | none                                                                       | 2026-01-01 |
| `outside-profit`                          | 0%                  | none           | `none`                                                                                              | financing, neutral   | none                                                                       | 2026-01-01 |

The modifiers `arrears`, `prepaid-annual`, `watched`, `owner-pay-tax`, `reimbursement`, `other-costs-line` and `financial-expenses-line` are no class. They say when a cost is paid, which tax Kuna waits for, which cost counts in the owner's cost, which balance an advance settles and which cost counts on other costs or on financial expenses whatever its class names. A category takes any of them beside its class.

## Revenue

Kuna counts this as sales revenue, from the invoices by the days they deliver. The profit tax base starts from the accounting profit (ZPD Art. 5(1)), which the accounts state on the accrual basis (ZoR Art. 15, HSFI). Revenue is also what the rate test reads: below the threshold the lower rate applies (ZPD Art. 6(6) and 6(7)).

Mark: `confirmed-consolidated`. The rate test's revenue, which leaves grants for special circumstances out, is a `reading`.

## Client refund

Kuna counts this as a refund of sales, matched to the client's invoices. It lowers revenue and so the profit the base starts from (ZPD Art. 5(1)).

Mark: `reading`.

## Grant

Kuna counts this as a grant, income as it is used: a fixed part when it is received, and the rest as the funded costs and assets are booked (HSFI 14.20 to 14.22, 15.37 and 15.38). The profit tax takes it as revenue when the accounts recognise it (ZPD Art. 5(1), 6(1)(5)).

Mark: `reading`.

## Other income

Kuna counts this as other operating income, such as an insurance payout or a debt written off. It enters the profit the base starts from (ZPD Art. 5(1)) but is not sales revenue.

Mark: `confirmed-consolidated`.

## Interest income

Kuna counts this as interest the company earns, such as on its bank account, on financial income. It enters the profit the base starts from (ZPD Art. 5(1)) like other income. The statements keep it apart from operating income, on the line "Ostali prihodi s osnove kamata" under financial income, as under [Profit and loss lines](#profit-and-loss-lines).

Mark: `confirmed-nn`.

## Deductible cost

Kuna counts this as a cost the profit tax allows (ZPD Art. 5(1)). The VAT on a purchase for the business is deducted as input VAT (ZPDV Art. 57(1) and 58(1)). A service from abroad is self-charged and deducted on the same return (ZPDV Art. 75(1)(6)), and VAT paid abroad is never reclaimed in Croatia, so it stays in the cost. Which rate a purchase carries is the supplier's fact, so the owner picks it per category.

A sponsorship with promotion of the company in return is advertising and belongs here too. PravPD Art. 30(8): "U darovanja iz članka 7. stavaka 7., 8. i 9. Zakona ne spadaju sponzorstva ako je zauzvrat učinjena promidžba tvrtke, proizvoda ili znaka sponzora ili darovatelja." Porezna uprava's instructions for the 2024 return add that such a payment is, as a rule, a cost of promotion. That it is allowed in full follows from ZPD Art. 5(1) and is a `reading`. A sponsorship to a recipient a ministry has listed counts more, as under [Listed sponsorship](#listed-sponsorship).

Payroll taxes and contributions are deductible costs too. They carry the `owner-pay-tax` modifier, so Kuna also counts them in the owner's cost.

Mark: `confirmed-consolidated`.

## Representation

Kuna counts this as representation: half of it added back to the profit tax base, with no VAT back.

ZPD Art. 7(1)(3) adds back "za 50% troškova reprezentacije (ugošćenja, darova sa ili bez utisnutog znaka tvrtke ili proizvoda, troškova odmora, športa...". The add-back takes the cost with its VAT, as the ruleset's representation rule records (ZPD Art. 7(1)(3), PravPD Art. 23). ZPDV Art. 61(1): "Porezni obveznik ne može odbiti pretporez za nabavu dobara i usluga za potrebe reprezentacije". Branded items not for sale and promotional items up to 22.00 a unit without VAT are not representation (ZPD Art. 7(6)).

Whether a meal or a gift is representation is the accountant's call.

Mark: `confirmed-nn`.

## Personal transport

Kuna counts this as personal car running costs: half added back to the profit tax base, and half of the VAT back.

ZPD Art. 7(1)(4) adds back the share of the costs of a car the company owns or leases, "osim troškova osiguranja i kamata", "ako se na osnovi korištenja sredstava za osobni prijevoz ne utvrđuje plaća". The consolidated text on zakon.hr prints "za 30% troškova" with "(nakon 01.01.2018. za 50%)" after it, and the ruleset records the 50% under NN 115/16. ZPD Art. 7(3) counts the costs with their VAT and names them: for a car the company owns "troškovi goriva i ulja, održavanja i popravaka, registracije i amortizacije" (point 1), and for a leased car the rent, fuel and upkeep, "a kod financijskog najma trošak amortizacije" (point 3). ZPDV Art. 61(2): the company "ne može odbiti 50% pretporeza obračunanog za nabavu ili najam osobnih automobila, uključujući nabavu svih dobara i usluga u vezi s tim dobrima". A personal car has at most eight seats besides the driver's. VAT paid abroad is never reclaimed in Croatia, so `foreign-vat` stays a cost. A supplier outside the VAT system charges none, so the class takes `none` too.

PravPD Art. 25(1) leaves some car costs out of the add-back: "U troškove iz članka 7. stavak 1. točka 4. Zakona za koje se povećava porezna osnovica ne spadaju troškovi osiguranja, kamata povezana s nabavom imovine (sredstva) i plaćeni porez na cestovna motorna vozila i porez na plovila, te naknade i pristojbe koje se obvezno prema posebnim propisima plaćaju pri registraciji sredstva za osobni prijevoz." Those go in a category of the class under [Vehicle insurance, interest, tax and fees](#vehicle-insurance-interest-tax-and-fees), not here. ZPD Art. 7(3)(1) still names "registracije" among the costs, so Kuna reads the paid registration service, such as the technical inspection with its VAT, as a running cost of this class, and only the fees and charges the law requires at registration as left out. That split is a `reading`. Text read on 9 November 2026 in the consolidated PravPD on zakon.hr, through NN 39/26. NN 16/25 and 39/26 leave Art. 25 alone.

A car's depreciation is a running cost too, by Art. 7(3)(1) and 7(3)(3). Kuna adds half of it back from the asset books, as under [Capital purchase](#capital-purchase).

Mark: `confirmed-nn`. Kuna adds back half of the cost that remains after the deductible VAT, which reads ZPD Art. 7(3)'s VAT as the VAT that stays a cost. That base is a `reading`.

Where the private use of the car is taxed as the employee's salary, the add-back does not apply. A class cannot say whether that is so, so Kuna adds the half back on every personal transport category. Whether it should for a given car is the accountant's call.

## Vehicle insurance, interest, tax and fees

Kuna counts this as car insurance, car loan interest, vehicle tax and registration fees: allowed in full, with no VAT. ZPD Art. 7(1)(4) leaves insurance and interest out of the car add-back, and PravPD Art. 25(1) adds the road motor vehicle tax (_porez na cestovna motorna vozila_) and the fees and charges the law requires at registration (_naknade i pristojbe koje se obvezno prema posebnim propisima plaćaju pri registraciji_), as quoted under [Personal transport](#personal-transport). Insurance and credit are exempt from VAT (ZPDV Art. 40(1)(a) and 40(1)(b)). A tax and a fee the state charges carry no VAT, so the class allows no VAT treatment but `none`.

Mark: `confirmed-consolidated`. Which registration costs are fees the law requires and which are a paid service is a `reading`, as under [Personal transport](#personal-transport).

## Non-deductible

Kuna counts this as fines and private costs, all of it added back. ZPD Art. 7(1)(7) adds back fines a competent body imposes, and Art. 7(1)(13) "sve druge rashode koji nisu izravno u svezi s ostvarivanjem dobiti". Art. 7(2) adds nothing back where income tax was paid on the item. The fines rule and the private cost rule both add back the whole cost, and Kuna counts them on one step, so it stops with an error if a later version of either changes its share.

A donation that does not qualify under [Donation](#donation) belongs here too: one to a recipient abroad, one that funds a political campaign, and one with a direct or indirect benefit to the company or a related person (ZPD Art. 7(1)(10)).

Default interest between related parties belongs here too, such as late interest the company owes its owner on a loan. ZPD Art. 7(1)(8) adds back "za zatezne kamate između povezanih osoba", and the fines rule cites it among the points it covers. The point has read so since NN 22/12 Art. 3 replaced Art. 7(1) from 1 March 2012, after NN 80/10 had deleted the old point 6 and moved it from point 9 to 8. No later amendment touches it: NN 115/16 changes points 3 and 4, and NN 114/23 point 10. PravPD Art. 29 adds the base back "za rashode zateznih kamata koje su proistekle iz odnosa osoba povezanih u smislu članka 13. stavka 2. Zakona", whether the related party is resident or not. ZPD Art. 13(2) counts as related a person who takes part directly or indirectly in the management, supervision or capital of the other, which a company's member does. Art. 7(2) drops the add-back where income tax is paid on the item, but ZPDoh Art. 65(2)(1) says "Kamatama iz stavka 1. ovoga članka ne smatraju se: 1. zatezne kamate", so an owner pays no income tax on default interest and the add-back always holds. New books start with the category `related-party-default-interest` in this class, with the `financial-expenses-line` modifier.

The PD form has no line of its own for Art. 7(1)(8). PravPD Art. 47(3) item 25 takes "ostala povećanja", and Kuna counts the interest on the one non-deductible step with the fines. Which line the accountant uses is a `reading`.

Mark: `confirmed-consolidated`. The default interest add-back is `confirmed-nn`. That Art. 7(2) never drops it for an owner rests on the consolidated ZPDoh and is a `reading`.

## Donation

Kuna counts this as a donation in Croatia for a public-benefit purpose, allowed up to 2% of revenue, with the rest added back on PD line 14.

ZPD Art. 7(7): "Porezno priznatim rashodima darovanja smatraju se darovanja u naravi ili novcu, u iznosu do 2 % prihoda ostvarenog prethodnog ili tekućeg poreznog razdoblja, koja su učinjena u tuzemstvu za kulturne, znanstvene, odgojno-obrazovne, zdravstvene, humanitarne, sportske, vjerske, ekološke i druge općekorisne svrhe udrugama, tijelima državne uprave, lokalne i područne (regionalne) samouprave i drugim osobama koje navedene djelatnosti obavljaju u skladu s posebnim propisima." That wording comes from NN 114/23 Art. 4, which applies from the return for 2024 (Art. 13(1) and 15). Paying a person's medical costs straight to the recipient or the clinic on credible papers counts as well (Art. 7(9)). Art. 7(1)(10) adds back "darovanja iznad svote iz stavaka 7. i. 9. ovoga članka i ... darovanja koja poreznom obvezniku ili povezanoj osobi donose izravnu ili neizravnu korist", and PravPD Art. 47(3) item 14 puts that amount on PD line 14.

The revenue is total revenue, PD line 1. Part X of the PD form asks for the donations as a share of "ukupnim prihodima prethodnog poreznog razdoblja" and of "ukupnim prihodima poreznog razdoblja" (PravPD Art. 47(5)). Porezna uprava's instructions for the 2024 return work an example where donations are 3% of the previous year's revenue and 2% of the current year's, and allow all of them. They also say donations are allowed "i u prvoj godini poslovanja ako porezni obveznik ostvari prihode". So Kuna takes the cap from whichever of the two years has more revenue, and a first year from its own. For the previous year it reads the accountant's PD line 1 from the year-end tab, and Kuna's own accrual of that year where the accountant's line is missing. An open year's cap grows as its revenue comes in. Taking the more favourable year is a `reading`.

A donation abroad, or one that does not meet Art. 7(7), is allowed at no amount, and goes in a category of the class under [Non-deductible](#non-deductible). Donations above 2% for a strategic project a ministry names (Art. 7(8), PravPD Art. 30(1) to 30(3)) and food donations (PravPD Art. 30(4)) are not modelled. A donation in money carries no VAT, so the class allows `none` only. A donation in kind of goods whose VAT was deducted is a supply (ZPDV Art. 7(3)), which Kuna does not count.

Text read on 13 November 2026 in the consolidated ZPD and PravPD on zakon.hr, through NN 128/26 for the database, and in NN 114/23.

Mark: `confirmed-nn` for the cap of 2% and the add-back. Which year's revenue sets it is a `reading`.

## Listed sponsorship

Kuna counts this as a sponsorship to a recipient a ministry has listed: a cost the profit tax allows, and from 2026 the base drops by it again on PD line 33.a.

ZPD Art. 6(1)(6), added by NN 151/25 Art. 2 and in force on 1 January 2026, decreases the base "za sponzorstava učinjena u tuzemstvu za kulturne, znanstvene, odgojno-obrazovne, zdravstvene, humanitarne, sportske, vjerske, ekološke i druge općekorisne svrhe subjektima kao što su udruge, zaklade, ustanove, samostalni umjetnici, pravne i fizičke osobe u sustavu sporta, ... a koji provode programe i aktivnosti od interesa za Republiku Hrvatsku". By Art. 6(8) the minister for the activity names the qualifying recipients by a decision, with the finance minister's prior consent. PD line 33.a takes "iznos rashoda nastalih u poreznom razdoblju za sponzorstva koji ispunjavaju uvjete iz članka 6. stavka 1. točke 6. Zakona odnosno ako se odnose na subjekte utvrđene odlukom nadležnog ministarstva" (PravPD Art. 47(3) item 33.a, added by NN 39/26 Art. 5 for the return for 2026 onward). So the whole cost, already an expense, comes off the base a second time. The cost is what is left after the VAT Kuna deducts, which is a `reading`. A sponsorship booked in 2025 is a cost and nothing more.

The Ministry of Tourism and Sport set its list for sport on 23 February 2026 and amended it on 10 June 2026. It says "Sponzorstvo podrazumijeva novčano ili materijalno davanje uz protučinidbu reklame", so the sponsorship is one with promotion in return. Its decisions are published as scans, and no other ministry's list was found, so whether a recipient is listed is the owner's to say. Neither the act nor the Pravilnik caps the decrease. Art. 6(3) lets these decreases create a loss with regard to the rules on state aid, and whether that limits them is open. Both points are on the [watch list](../sources/watch-list.md#company-classes).

A sponsorship to a recipient on no list is advertising, under [Deductible cost](#deductible-cost).

Mark: `confirmed-nn`. The decrease net of the deductible VAT is a `reading`.

## Capital purchase

Kuna counts this as an asset above the threshold, depreciated over its life. An item costing more than 665.00 a unit and lasting longer than a year is a long-term asset (ZPD Art. 12(3), HSFI 6.19 and 6.20). Below the threshold it is small inventory, written off when put in use. A personal car bought as an asset keeps half of its VAT, as under personal transport. The VAT its payment cannot deduct, a car's half or the VAT on the owner's private share, is part of what the asset costs, so Kuna depreciates the net cost on the assets tab with that VAT added, and tests the threshold and the car cap on the same cost. Assets one payment buys share its VAT by their net costs. Counting non-deductible VAT in the cost is a `reading`, since the HSFI text was not loaded for it.

Mark: `confirmed-nn`.

A personal car's depreciation counts only up to a cost of 54,000.00 per car (ZPD Art. 12(13), PravPD Art. 22(3)), and Kuna adds the rest back in full on PD line 18. ZPD Art. 7(3)(1) and 7(3)(3) count the depreciation of an owned or finance-leased car among the costs of which Art. 7(1)(4) adds half back, and PravPD Art. 25(3) keeps a car whose depreciation the cap cuts in that count: "U obračun troškova iz stavka 1. ovoga članka uključuju se i troškovi prijevoznih sredstava za koje se ne priznaje trošak amortizacije u smislu članka 22. stavak 3. ovoga Pravilnika." So Kuna adds back half of the depreciation the cap allows on PD line 7, beside the car's running costs, for every asset in the car group. Text read on 9 November 2026 in the consolidated ZPD and PravPD on zakon.hr, through NN 128/26 for the database, NN 151/25 for the act and NN 39/26 for the Pravilnik.

Mark: `confirmed-consolidated`. Taking the half from the allowed depreciation alone, and not from the part above the cap that is already added back in full, is a `reading`. So is adding it back for every car: PravPD Art. 25(2) leaves out a car used only for an activity such as a driving school, a taxi or rental, and ZPD Art. 7(1)(4) a car whose private use is taxed as salary, and the assets tab says neither.

## Corporate income tax

Kuna counts this as profit tax paid or refunded, not a cost. The base is the profit before the tax. The monthly advances (ZPD Art. 34(1)) and the balance due or refunded on the return (ZPD Art. 35) settle the liability with the state.

Mark: `confirmed-consolidated`.

## VAT settlement

Kuna counts this as VAT paid or refunded, not a cost. A VAT payment settles the return, and a credit is refunded on request or carried forward (ZPDV Art. 66(1) and 66(2)). Kuna takes it out of profit whatever its bucket, so operating and taxes are both allowed.

Mark: `confirmed-consolidated`.

## Profit distribution

Kuna counts this as a profit payout, or the tax withheld on it, not a cost. Only distributable profit may be paid out (ZTD Art. 406(1)). The dividend tax is withheld at payout (ZPDoh Art. 69 and 70). The tax's category carries the `owner-pay-tax` modifier beside this class.

Mark: `confirmed-consolidated`.

## Salary

Kuna counts this as an employee's net salary, from which it works out the contributions and income tax (ZDop Art. 13(1) and 14(1)(1), ZPDoh Art. 19 and 24(3)).

Mark: `confirmed-consolidated`.

## Tax-free payments

Kuna counts this as one tax-free payment to an employee, one class for each payment of the caps table, such as `tax-free:results-bonus` (ZPDoh Art. 9(1)(9), PravPDoh Art. 7(2) as replaced by NN 16/25). What is paid above a cap is salary.

Mark: `confirmed-nn`. Whether a gift in kind counts inside the 700.00 a year of item 25 is `unconfirmed`.

## Owner rent

Kuna counts this as rent paid to the owner. The owner pays income tax on it at 12% after a flat 30% of expenses (ZPDoh Art. 57(1) and 62(1)).

Mark: `confirmed-consolidated`.

## Owner benefit

Kuna counts this as the owner's private share of company costs, in the owner-pay bucket. ZPDoh Art. 66(1) taxes a member's private use of the company's assets and services as capital income. ZPD Art. 7(1)(13) adds private costs back to the profit tax base, unless income tax was paid on them (Art. 7(2)). A cost a tax audit finds is added back even then (Art. 7(1)(12)).

The tax is 36% of the value grossed up for the tax itself. PravPDoh Art. 70(12) says of capital income in kind that "vrijednost primitka u naravi (koji uključuje i možebitni porez na dodanu vrijednost) uvećava se za porez na dohodak". So the base is the value with VAT divided by 0.64, and the tax is 56.25% of that value: a private share of 100.00 with VAT carries 56.25 of tax. An Informator article of 14 November 2024 works an audit example with the same factor of 1.5625. Text read on 16 November 2026 in the Porezna uprava consolidation of the Pravilnik through NN 157/25. NN 16/25 and NN 157/25 do not touch Art. 70, and an NN title search of 16 November 2026 found no 2026 amendment through NN 131/26. `hr.pit.hidden-distribution` holds it as `confirmed-consolidated`.

Mark: `reading`. Kuna adds nothing back for the private share and counts no tax on it. Whether that holds depends on the income tax being paid, so it is on the [watch list](../sources/watch-list.md#company-classes).

The VAT on the private share is not deductible, as under [Private share of a cost](#private-share-of-a-cost).

## Private share of a cost

Kuna deducts the input VAT on a cost the owner partly uses privately only for the business share, and counts the VAT on the private share as part of the cost. The private share is the row's owner share, counted where the cash screens count it: on a row in operating cost, with the owner-pay module on and one owner-benefit category.

ZPDV Art. 58(8): "Ako se radi o nekretninama ili drugim gospodarskim dobrima koja su dio poslovne imovine poreznog obveznika i koja se koriste i za potrebe poslovanja poreznog obveznika i za njegove privatne potrebe ili za privatne potrebe njegovih zaposlenika ili općenito u druge svrhe osim za potrebe obavljanja njegove djelatnosti, PDV se može odbiti samo u dijelu koji se koristi u poslovne svrhe poreznog obveznika." The article names property and other business assets. For a service the same limit follows from Art. 58(1), which deducts VAT only on supplies "za potrebe njegovih oporezivih transakcija". PravPDV Art. 137(3) states it for both: "Ako se isporučeno dobro ili usluga koristi u poslovne i neposlovne svrhe, a moguće je odrediti udjel korištenja u neposlovne svrhe, pretporez se mora podijeliti prema svrsi uporabe na dio koji se može i na dio koji se ne može odbiti. Ovaj način razgraničenja provodi se ako se radi o nekretninama, a osobito o pokretnim dobrima koja se u gospodarskom prometu količinski određuju po broju, mjeri ili težini te kod korištenja usluga." An owner share is such a known share, so goods and services split alike.

Only where no share can be set may the company take the whole supply into the business, deduct in full and charge VAT on the private use as a supply (PravPDV Art. 137(4), ZPDV Art. 7(3) and 8(3)(a)). With a share on the row that route is closed, and Kuna does not model it. PravPDV Art. 137(2) counts use that is almost all business as all business, and use that is barely business as all private, without a figure. Kuna takes the owner share as it stands.

**The reverse charge.** The company owes the VAT on the whole of a service from a supplier abroad (ZPDV Art. 75(1)(6)) and deducts it on the same return (Art. 58(2)). The output VAT stays whole, and only the deduction is cut to the business share, so the two no longer cancel out and the company pays the VAT on the private share with the return. The `reverse-charge` treatment names no rate, so Kuna self-charges the standard rate. That is a `reading`.

**Personal cars.** ZPDV Art. 61(2) cuts the deduction on a personal car and all goods and services for it to 50%, and Art. 8(5) and PravPDV Art. 16(3) say its private use is then no supply. Porezna uprava reads the 50% as the private share: "smatra se da pretporez nije odbijen u dijelu u kojem se prijevozna sredstva koriste u privatne svrhe", and "odbitak pretporeza uključujući odbitak 50% pretporeza nije moguć u situacijama kada se prijevozna sredstva za osobni prijevoz koriste isključivo za privatne potrebe" (opinion of 27 March 2018). Its opinion of 17 April 2026 rests the 50% on Council Implementing Decision (EU) 2018/1994 for cars "koji se ne upotrebljavaju isključivo u poslovne svrhe". So a `car-50` row keeps half of its VAT whatever its owner share, and deducts nothing at a share of 100%. That is a `reading` of guidance.

**The VAT return.** PravPDV Art. 175 and 176, as NN 11/26 set them:

| Purchase                             | Output VAT                | Input VAT deducted                             | The VAT on the private share |
| ------------------------------------ | ------------------------- | ---------------------------------------------- | ---------------------------- |
| Domestic at 25%, 13% or 5%           | None                      | III.3, III.2 or III.1, the business share only | On no line, stays in cost    |
| A service from an EU supplier at 25% | II.10, whole base and VAT | III.10, the business share only                | On no line, stays in cost    |
| A service from outside the EU at 25% | II.13, whole base and VAT | III.13, the business share only                | On no line, stays in cost    |
| A personal car or its running costs  | None                      | III.3, half of the VAT, with the base on VI.1  | On no line, stays in cost    |

Art. 176 says for III.1 to III.3 that a split deduction shows "pripadajući dio porezne osnovice". That III.10 and III.13 take the business share of the base too is a `reading`.

**Where the private VAT goes.** It stays in the cost, so Year counts the cost with it and the input VAT and the VAT owed to the company without it. On an asset it joins the asset's cost, as under [Capital purchase](#capital-purchase). The owner benefit counts it as the owner's. For VAT the supplier charges, the owner's part of the row already holds it. For the reverse charge the VAT is paid with the return and not in the row, so the row gets a third part: the owner's part carries the VAT on top of its share of the row, and a part in the VAT settlement category takes it back off. The business part keeps its own share, and the parts still add up to what the bank shows. The profit tax counts the private share, VAT included, as under [Owner benefit](#owner-benefit).

**A closed year.** Kuna recounts every year, 2025 included. Where the accountant deducted the VAT on the private share in full, a closed year's cost lines add up to the accountant's only without that VAT. Kuna then takes the accountant's figure and shows the difference as one judgement, "VAT on the owner's private share, deducted as the accountant booked it". It covers the VAT kept in the year's costs, in small inventory written off and in disposals, and what the VAT in an asset's cost adds to depreciation, which must then agree with the accountant's depreciation where the year-end tab has it. The same judgement carries the VAT into what the state owes at the year end and takes it out of the assets' book value, and the cost lines are placed as the accountant places them.

**Dating.** The rule holds from 1 January 2025, the first day the ruleset covers, through 2026. NN 32/26 and NN 48/26 amend only ZPDV Art. 38 and add Art. 38.a, NN 11/26 and NN 35/26 leave PravPDV Art. 11, 16 and 137 alone, and an NN title search of 13 November 2026 found no other 2026 amendment of the act or the Pravilnik.

Mark: `confirmed-consolidated` for the split of goods and services. The reverse charge's rate and return lines and the car at a 100% share are `reading`.

## Owner loan out

Kuna counts this as a loan to the owner. The interest has to reach the related-party rate (ZPD Art. 14(3)), a rate below 2% is a benefit in kind (ZPDoh Art. 21(3)), and a sole member's deal with the company needs a written record (ZTD Art. 426(8)). Settings' loan switch shows loans in owner-pay or financing, so both are allowed.

The benefit is the interest at 2% a year less the interest agreed (PravPDoh Art. 22(3) point 6). Like every benefit in kind of an employee, it is grossed up for the contributions and the income tax before the tax is worked out (Art. 22(4) and 23(3)): "vrijednost primitaka u naravi uvećava se za doprinose za obvezna osiguranja iz primitka, porez na dohodak". Kuna values the benefit and does not work out its tax. Text read on 16 November 2026 in the Porezna uprava consolidation of the Pravilnik through NN 157/25. NN 16/25 and NN 157/25 do not touch Art. 22 or 23. `hr.pit.loan-benefit` holds it as `confirmed-consolidated`.

Mark: `confirmed-nn`.

## Owner loan repaid

Kuna counts this as the owner repaying a loan, with its interest at the related-party rate (ZPD Art. 14(3)). Owner-pay and financing are both allowed, as for the loan out.

Mark: `confirmed-nn`.

## Outside profit

Kuna counts this as outside profit: transfers between the company's accounts, bank loans and their repayment, share capital, and reimbursements between the owner and the company. None of them is income or an expense, so none enters the profit the base starts from (ZPD Art. 5(1)).

Mark: `reading`.

## Profit and loss lines

A category counts on the line where the accountant's konto lines on the year-end tab put it, by the konto's first two digits. Where none names it, a tax owed because someone was paid counts on personnel costs, a category with the `other-costs-line` modifier on other costs, one with the `financial-expenses-line` modifier on financial expenses, and any other category on the line its class names. A category with no class counts by its bucket: owner pay on personnel costs, taxes on other costs and the rest on material costs. The lines follow the profit and loss of the annual statements, as the Pravilnik o strukturi i sadržaju godišnjih financijskih izvještaja (NN 107/25, from the statements for 2025) sets it: II.2 Materijalni troškovi with II.2.c Ostali vanjski troškovi, II.3 Troškovi osoblja, II.5 Ostali troškovi, II.6 to II.8 the impairment, provisions and Ostali poslovni rashodi, which Kuna keeps on one line, III Financijski prihodi with III.7 Ostali prihodi s osnove kamata, and IV Financijski rashodi with IV.3 Rashodi s osnove kamata i slični rashodi.

No act sets a chart of accounts, as [Books and kontos](books-and-kontos.md) says. Each class's line follows the account most accountants book it on in the RRiF chart (27th edition, 2024), whose class 4 groups map to those lines: 40 and 41 on material costs, 42 on personnel costs, 46 on other costs, 47 on financial expenses and 48 on other operating expenses, and in class 7, 77 on financial income and 78 on other operating income.

| Class                                     | RRiF account                                                                                         | Line                                            |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `other-income`                            | 78, Ostali poslovni prihodi                                                                          | other operating income                          |
| `interest-income`                         | 771, Prihodi od kamata                                                                               | financial income                                |
| `deductible-cost`                         | 40 materials and 41 outside services, and in the taxes bucket 466 memberships and 467 taxes and fees | material costs, other costs in the taxes bucket |
| `representation`                          | 418, Usluge reprezentacije – ugošćivanja, hospitality and gifts bought from others                   | material costs                                  |
| `personal-transport`                      | 4075 fuel, 4055 and 4125 upkeep, 4130 registration, 4143 leasing                                     | material costs                                  |
| `vehicle-insurance-interest-tax-and-fees` | 4642 insurance and 4670 vehicle tax, beside 4138 fees and 4730 interest                              | other costs                                     |
| `non-deductible`                          | 4840 fines and 4891 costs not tied to earning profit                                                 | other operating expenses                        |
| `donation`                                | 486, Darovanje do 2 % od ukupnog prihoda                                                             | other operating expenses                        |
| `listed-sponsorship`                      | 4153, Trošak sponzoriranja športa i kulture u cilju promidžbe                                        | material costs                                  |
| `capital-purchase`                        | 4040, Troškovi uredskog sitnog inventara, for a purchase no asset row claims                         | material costs                                  |
| `salary`                                  | 42, Troškovi osoblja – plaće                                                                         | personnel costs                                 |
| `tax-free:*`                              | 460 travel and per diems, 462 rewards, gifts and support                                             | other costs                                     |
| `owner-rent`                              | 4140, Zakupnine – najamnine nekretnina                                                               | material costs                                  |
| `owner-benefit`                           | 4893, a member's private use on which income tax is charged                                          | other operating expenses                        |

Payroll taxes and contributions carry the `owner-pay-tax` modifier and count on personnel costs, as 42 does. Representation is 463 only for the company's own goods and services, which a class cannot tell apart, so Kuna takes 418. A class whose costs spread over several accounts, such as `deductible-cost` and `vehicle-insurance-interest-tax-and-fees`, takes the account that covers most of it, and the accountant's konto lines move a category to its own account. A deductible cost the chart keeps in group 46 carries the `other-costs-line` modifier instead: new books start with it on travel (460), insurance (464), bank fees (465, Bankovne usluge i troškovi platnog prometa) and training (4690). Interest on a late payment of a tax or contribution sits on 4741 in group 47, so the `late-payment-interest` category new books start with carries the `financial-expenses-line` modifier, as [Interest on late payments](state-payments.md#interest-on-late-payments) says. Default interest between related parties sits on 4742, Zatezne kamate između povezanih osoba (por. neprizn.), in the same group, so the `related-party-default-interest` category new books start with carries that modifier beside its `non-deductible` class.

Mark: `confirmed-nn` for the statement lines. The account of each class is a `reading` of the RRiF chart, a private book.

## Worked example

Made-up figures, on the rules of 2026:

- A client dinner of 100.00 in a representation category. Kuna counts the whole 100.00 as a cost with no VAT back, and adds 50.00 back to the tax base.
- A fuel bill of 125.00 in a personal transport category, with 25.00 of VAT inside. Kuna counts 12.50 as input VAT, 112.50 as the cost, and adds 56.25 back.
- A donation of 2,000.00 to a youth choir in a donation category, in a year with revenue of 80,000.00 and 60,000.00 the year before. The cap is 2% of 80,000.00, which is 1,600.00. Kuna counts the whole 2,000.00 as a cost and adds 400.00 back on PD line 14.
- A sponsorship of 1,000.00 to a sports club on the ministry's list, with no VAT, in a listed sponsorship category in 2026. Kuna counts 1,000.00 as a cost and takes another 1,000.00 off the base on PD line 33.a.
- Default interest of 200.00 the company owes its owner for paying back a loan late, in the related-party default interest category. Kuna counts 200.00 on financial expenses and adds all 200.00 back, so profit falls by 200.00 and the profit tax at 10% stays the same.
- An insurance policy of 400.00 and a registration fee of 60.00 for the same car, in a vehicle insurance, interest, tax and fees category. Kuna counts the whole 460.00 as an allowed cost and adds nothing back.
- An AI service of 100.00 a month from an EU supplier, with no VAT on the invoice, in a deductible cost category with the reverse charge and an owner share of 50%. Kuna self-charges 25.00 on line II.10 and deducts 12.50 on III.10, so the company pays 12.50 with the return. Year counts 112.50 as the cost. The owner's part of the row is 62.50, the VAT included, the business part 50.00, and a third part of 12.50 in the VAT settlement category takes the VAT back off the row.
- A laptop of 1,250.00 with 250.00 of VAT inside, at an owner share of 30%. Kuna deducts 175.00 and keeps 75.00 in the cost, which is 1,075.00. The owner's part of the row is 375.00, its 75.00 of VAT included.
- The same car on the assets tab at a cost of 40,000.00, put in use in December 2025. At 20% it depreciates 8,000.00 in 2026, all of it under the 54,000.00 cap. Kuna adds 4,000.00 back on PD line 7, which is 400.00 of profit tax at 10%.

## Open points

- The owner's private share, as under [Owner benefit](#owner-benefit).
- The rate and the return lines of a reverse-charged service with a private share, and a car used only privately, as under [Private share of a cost](#private-share-of-a-cost).
- An asset's non-deductible VAT in its cost, as under [Capital purchase](#capital-purchase).
- Half of a personal car's depreciation, taken from what the cap allows and for every car, as under [Capital purchase](#capital-purchase).
- Which registration costs the add-back leaves out, as under [Personal transport](#personal-transport).
- The car add-back where private use is taxed as salary, as under [Personal transport](#personal-transport). The class cannot express it.
- The base of the car add-back, as under [Personal transport](#personal-transport).
- Gifts in kind inside the 700.00 a year, as under [Tax-free payments](#tax-free-payments).
- Which year's revenue sets the donation cap, as under [Donation](#donation).
- Which recipients the ministries list, and whether the sponsorship decrease is limited as state aid, as under [Listed sponsorship](#listed-sponsorship).

## Sources

- Zakon o porezu na dobit (ZPD), consolidated, "na snazi od 01.01.2026.", NN 177/04 to 151/25: Art. 5(1), 6(6), 6(7), 7(1)(3), 7(1)(4), 7(1)(7), 7(1)(13), 7(2), 7(3), 7(6), 12(3), 14(3), 34(1) and 35. https://www.zakon.hr/z/99/zakon-o-porezu-na-dobit, loaded on 4 November 2026.
- Zakon o porezu na dobit (ZPD), consolidated, same text: Art. 7(1)(4), 7(3) and 12(13), and NN 151/25, which changes Art. 7 only in paragraph 9. Reloaded on 9 November 2026, the database "ažurirana 08.11.2026. zaključno sa NN 128/26".
- Zakon o porezu na dobit (ZPD), consolidated, same text: Art. 6(1)(6), 6(3), 6(8), 7(1)(10), 7(7) to 7(9). Reloaded on 13 November 2026, the database "ažurirana 08.11.2026. zaključno sa NN 128/26". NN 114/23 Art. 4, 13 and 15 (https://narodne-novine.nn.hr/clanci/sluzbeni/2023_10_114_1613.html) and NN 151/25 Art. 2 and 13 (https://narodne-novine.nn.hr/clanci/sluzbeni/2025_12_151_2261.html) were read in NN. An NN title search of 13 November 2026 found no amendment of the act or the Pravilnik in 2026 through NN 130/26 after NN 39/26.
- Pravilnik o strukturi i sadržaju godišnjih financijskih izvještaja, NN 107/25, Annex I, the profit and loss for entrepreneurs, lines II.2, II.3, II.5 to II.8 and III.7, and Art. 10 and 11, which apply it to periods from 1 January 2025 and repeal NN 95/16. https://narodne-novine.nn.hr/clanci/sluzbeni/2025_07_107_1530.html, loaded on 13 November 2026, and line IV.3 on 27 November 2026.
- RRiF-ov računski plan za poduzetnike, 27th edition, 2024, classes 4 and 7: groups 40 to 48, 77 and 78 and the accounts named under [Profit and loss lines](#profit-and-loss-lines). https://www.rrif.hr/dok/preuzimanje/RRIF-RP2024.pdf, loaded on 13 November 2026, and account 4741 on 27 November 2026. The 28th edition of March 2025 is a book whose preview shows no accounts.
- Pravilnik o porezu na dobit (PravPD), consolidated, NN 95/05 to 39/26: Art. 30 and 47(3) items 14 and 33.a, and 47(5), loaded on 13 November 2026. NN 39/26 Art. 5, 10 and 12 were read in NN.
- Porezna uprava, instructions for the profit tax return for 2024, KLASA 410-01/25-01/404, 8 April 2025, on PD line 14 and part X. https://porezna-uprava.gov.hr/Misljenja/Detaljno/2602, loaded on 13 November 2026. Guidance, not law.
- Ministry of Tourism and Sport, "Porezne olakšice za sponzorstva". https://mint.gov.hr/sport-21680/porezni-poticaji-u-sportu/porezne-olaksice-za-sponzorstva/24228, loaded on 13 November 2026. Its two decisions are scans that were not read.
- Pravilnik o porezu na dobit (PravPD), consolidated, NN 95/05 to 39/26: Art. 22(3), 25(1), 25(2) and 25(3). https://www.zakon.hr/cms.htm?id=60061, loaded on 9 November 2026. NN 16/25 (https://narodne-novine.nn.hr/clanci/sluzbeni/2025_01_16_151.html) and NN 39/26 (https://narodne-novine.nn.hr/clanci/sluzbeni/2026_04_39_469.html) were read for the articles they amend, and touch neither Art. 22 nor 25. No 2026 issue through NN 129/26 carries a further amendment of the act or the Pravilnik, by an NN title search of 9 November 2026.
- Zakon o porezu na dodanu vrijednost (ZPDV), consolidated, "na snazi od 30.03.2026.": Art. 40(1)(a) and (b), 57(1), 58(1), 61(1), 61(2), 66(1), 66(2) and 75(1)(6). https://www.zakon.hr/z/1455/zakon-o-porezu-na-dodanu-vrijednost, loaded on 4 November 2026.
- Zakon o porezu na dodanu vrijednost (ZPDV), consolidated, the database "ažurirana 08.11.2026. zaključno sa NN 128/26": Art. 7(3), 8(3) to 8(5), 58(1), 58(2), 58(8), 61(2) and 75(1)(6). Reloaded on 13 November 2026. NN 32/26 (https://narodne-novine.nn.hr/clanci/sluzbeni/2026_03_32_377.html) and NN 48/26 (https://narodne-novine.nn.hr/clanci/sluzbeni/2026_05_48_578.html) were read in NN.
- Pravilnik o porezu na dodanu vrijednost (PravPDV), consolidated, NN 79/13 to 35/26: Art. 11(1), 16(3), 137(2) to 137(4), 175 and 176. https://www.zakon.hr/cms.htm?id=60055, loaded on 13 November 2026, the database through NN 128/26. NN 11/26 (https://narodne-novine.nn.hr/clanci/sluzbeni/2026_01_11_90.html) and NN 35/26 (https://narodne-novine.nn.hr/clanci/sluzbeni/2026_04_35_427.html) were read in NN. An NN title search of 13 November 2026 for "dodanu vrijednost" found no other 2026 item.
- Porezna uprava, opinion on personal transport, 27 March 2018, https://porezna-uprava.gov.hr/Misljenja/Detaljno/2334, and opinion on benefits in kind and Fiskalizacija 1.0, 17 April 2026, https://porezna-uprava.gov.hr/Misljenja/Detaljno/2705, both loaded on 13 November 2026. Guidance, not law.
- Zakon o porezu na dohodak (ZPDoh): Art. 9(1)(9), 19, 21(3), 24(3), 57(1), 62(1), 66(1), 69 and 70. https://www.zakon.hr/z/85/zakon-o-porezu-na-dohodak
- Pravilnik o izmjenama i dopunama Pravilnika o porezu na dohodak, NN 16/25, Art. 2 replacing Art. 7(2). https://narodne-novine.nn.hr/clanci/sluzbeni/2025_01_16_148.html
- Pravilnik o porezu na dohodak (PravPDoh), the Porezna uprava consolidation, NN 10/17 to 157/25: Art. 22(3) point 6, 22(4), 23(3) and 70(12). https://porezna-uprava.gov.hr/Propisi/GetBasicData/4, loaded on 16 November 2026. NN 16/25 (https://narodne-novine.nn.hr/clanci/sluzbeni/2025_01_16_148.html) and NN 157/25 (https://narodne-novine.nn.hr/clanci/sluzbeni/2025_12_157_2365.html) were read in NN and touch none of these articles.
- Zakon o porezu na dobit (ZPD), consolidated, the database "ažurirana 08.11.2026. zaključno sa NN 128/26": Art. 7(1)(12), 7(1)(13) and 7(2). Reloaded on 16 November 2026.
- Zakon o porezu na dobit (ZPD), consolidated, "na snazi od 01.01.2026.", the database "ažurirana 19.11.2026. zaključno sa NN 128/26": Art. 7(1)(8), 7(2) and 13(2). Reloaded on 2 December 2026. NN 22/12 Art. 3 and 10 (https://narodne-novine.nn.hr/clanci/sluzbeni/2012_02_22_571.html), NN 80/10 (https://narodne-novine.nn.hr/clanci/sluzbeni/2010_06_80_2277.html), NN 115/16 (https://narodne-novine.nn.hr/clanci/sluzbeni/2016_12_115_2527.html), NN 114/23 (https://narodne-novine.nn.hr/clanci/sluzbeni/2023_10_114_1613.html) and NN 151/25 (https://narodne-novine.nn.hr/clanci/sluzbeni/2025_12_151_2261.html) were read in NN for what they change in Art. 7(1). The original act, NN 177/04 (https://narodne-novine.nn.hr/clanci/sluzbeni/2004_12_177_3067.html), had the point as 9. An NN title search of 2 December 2026 found only NN 39/26 and NN 53/26 among 2026 items on the profit tax through NN 139/26, and neither amends the act.
- Pravilnik o porezu na dobit (PravPD), consolidated, the database "ažurirana 19.11.2026. zaključno sa NN 128/26": Art. 29 and 47(3) items 11, 24 and 25. https://www.zakon.hr/cms.htm?id=60061, loaded on 2 December 2026.
- Zakon o porezu na dohodak (ZPDoh), consolidated, "na snazi od 01.01.2025.", the database "ažurirana 19.11.2026. zaključno sa NN 128/26": Art. 65(2)(1). https://www.zakon.hr/z/85/zakon-o-porezu-na-dohodak, loaded on 2 December 2026.
- RRiF-ov računski plan za poduzetnike, 27th edition, 2024: group 474 Zatezne kamate, account 4742 "Zatezne kamate između povezanih osoba (por. neprizn.)". https://www.rrif.hr/dok/preuzimanje/RRIF-RP2024.pdf, loaded on 2 December 2026.
- Informator, "Izuzimanja ili skrivene isplate dobiti s poreznog gledišta", 14 November 2024, example 3. https://www.informator.hr/strucni-clanci/izuzimanja-ili-skrivene-isplate-dobiti-s-poreznog-gledista, loaded on 16 November 2026. Secondary.
- Zakon o doprinosima (ZDop): Art. 13(1) and 14(1)(1), as the ruleset cites them.
- Zakon o trgovačkim društvima (ZTD): Art. 406(1) and 426(8), as the ruleset cites them.
- Zakon o računovodstvu (ZoR) Art. 15, and the HSFI as the ruleset cites them.

The ruleset on Settings, Tax rules gives each rule's act, issues and article, with the day it was loaded.
