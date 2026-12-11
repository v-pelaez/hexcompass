// @3d-dice/dice-box ships no types: only the part of its API that this site uses is declared
declare module '@3d-dice/dice-box' {
  export interface DieRoll {
    sides: number
    value: number
    groupId: number
    rollId: number
  }

  export default class DiceBox {
    constructor(config: { container: string, assetPath: string, scale?: number })
    themesLoadedData: Record<string, unknown>
    init(): Promise<this>
    // Clears the table, throws the dice and resolves once all of them have settled
    roll(notation: { qty: number, sides: number }[]): Promise<DieRoll[]>
    clear(): this
  }
}
