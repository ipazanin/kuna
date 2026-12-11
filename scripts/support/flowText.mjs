/**
 * Whether an element's text holds `wanted`, reading every run of whitespace, non-breaking spaces among them, as one space.
 * Flows also send it into the page, so it uses nothing outside itself.
 */
export function textHolds(shown, wanted) {
  return shown.replace(/\s+/g, ' ').includes(wanted.replace(/\s+/g, ' ').trim())
}

/** What a flow passes to a words function for each value of the sentence it does not know, so the sentence can be cut where the values go. */
export const PLACEHOLDER = '\u0000'

/**
 * The stretches of a sentence that hold words, in order and trimmed, cut where `placeholder` stood when the sentence was written with it.
 * They are the same in every build whatever the placeholder reads as, so a flow takes the first, the last or each of them.
 */
export function fragmentsAround(sentence, placeholder = PLACEHOLDER) {
  return sentence
    .split(placeholder)
    .map((stretch) => stretch.trim())
    .filter((stretch) => stretch !== '')
}
