/** The address cut after each slash, so a screen can offer a line break there. The parts joined again are exactly the address. */
export function addressBreaks(address: string): string[] {
  return address.split(/(?<=\/)/)
}
