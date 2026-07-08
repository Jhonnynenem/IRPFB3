import Decimal from 'decimal.js';
import { InvalidArgumentError } from '../../../shared/domain/errors';
import { Quantity } from '../value-objects/Quantity';
import { CostBasis } from '../value-objects/CostBasis';
import { AverageCost } from '../value-objects/AverageCost';

/**
 * Serviço especializado em cálculos de custo médio ponderado.
 * Isolamento de lógica complexa de matemática financeira.
 * 
 * Referência: IN RFB 1.598/2015 - Custo Médio Ponderado
 */
export class AverageCostCalculator {
  /**
   * Calcula novo custo médio após uma compra
   * CMP = (custo_atual + custo_compra) / (qtd_atual + qtd_compra)
   */
  static calculateNewAverageCostAfterBuy(
    currentQuantity: Quantity,
    currentCostBasis: CostBasis,
    buyQuantity: Quantity,
    buyCostBasis: CostBasis
  ): AverageCost {
    const newQuantity = currentQuantity.add(buyQuantity);
    const newCostBasis = currentCostBasis.add(buyCostBasis);

    return new AverageCost(newCostBasis, newQuantity);
  }

  /**
   * Calcula novo custo médio após uma venda (FIFO)
   * Remove custo proporcional à quantidade vendida
   * CMP_novo = custo_remanescente / qtd_remanescente
   */
  static calculateNewAverageCostAfterSell(
    currentQuantity: Quantity,
    currentCostBasis: CostBasis,
    sellQuantity: Quantity
  ): AverageCost | null {
    if (sellQuantity.isGreaterThan(currentQuantity)) {
      throw new InvalidArgumentError(
        'Sell quantity cannot exceed current quantity'
      );
    }

    const newQuantity = currentQuantity.subtract(sellQuantity);

    if (newQuantity.isZero()) {
      return null;
    }

    // Proporcional: custo_removido = custo_total × (qtd_vendida / qtd_total)
    const proportion = sellQuantity.value.dividedBy(currentQuantity.value);
    const costRemoved = new CostBasis(
      currentCostBasis.value.times(proportion)
    );
    const newCostBasis = currentCostBasis.subtract(costRemoved);

    return new AverageCost(newCostBasis, newQuantity);
  }

  /**
   * Calcula custo médio após bônus
   * Quantidade aumenta, custo total permanece igual
   * CMP_novo = custo_total / (qtd_atual + qtd_bônus)
   */
  static calculateNewAverageCostAfterBonus(
    currentQuantity: Quantity,
    currentCostBasis: CostBasis,
    bonusQuantity: Quantity
  ): AverageCost {
    const newQuantity = currentQuantity.add(bonusQuantity);
    // Custo não muda com bônus
    return new AverageCost(currentCostBasis, newQuantity);
  }

  /**
   * Calcula custo médio após split (desdobramento)
   * Quantidade multiplica por fator, custo total permanece igual
   * CMP_novo = custo_total / (qtd_atual × fator)
   */
  static calculateNewAverageCostAfterSplit(
    currentQuantity: Quantity,
    currentCostBasis: CostBasis,
    factor: Decimal
  ): AverageCost {
    if (factor.lte(0)) {
      throw new InvalidArgumentError('Split factor must be positive');
    }

    const newQuantity = currentQuantity.multiply(factor);
    // Custo não muda com split
    return new AverageCost(currentCostBasis, newQuantity);
  }

  /**
   * Calcula custo médio após reverse split (agrupamento)
   * Quantidade divide por fator, custo total permanece igual
   * CMP_novo = custo_total / (qtd_atual ÷ fator)
   */
  static calculateNewAverageCostAfterReverseSplit(
    currentQuantity: Quantity,
    currentCostBasis: CostBasis,
    factor: Decimal
  ): AverageCost {
    if (factor.lte(0)) {
      throw new InvalidArgumentError('Reverse split factor must be positive');
    }

    const newQuantity = currentQuantity.divide(factor);
    // Custo não muda com reverse split
    return new AverageCost(currentCostBasis, newQuantity);
  }

  /**
   * Retorna o valor total investido em uma posição
   * Valor = quantidade × CMP
   */
  static calculateTotalInvestment(
    quantity: Quantity,
    averageCost: AverageCost
  ): Decimal {
    return quantity.value.times(averageCost.value);
  }

  /**
   * Retorna o valor não realizado de uma posição (com preço de mercado)
   * Valor não realizado = quantidade × preço_atual
   */
  static calculateUnrealizedValue(
    quantity: Quantity,
    currentPrice: Decimal
  ): Decimal {
    if (currentPrice.isNegative()) {
      throw new InvalidArgumentError('Current price cannot be negative');
    }
    return quantity.value.times(currentPrice);
  }

  /**
   * Calcula ganho/perda não realizado
   * Ganho/Perda = (preço_atual × qtd) - (CMP × qtd)
   */
  static calculateUnrealizedGainLoss(
    quantity: Quantity,
    averageCost: AverageCost,
    currentPrice: Decimal
  ): Decimal {
    const currentValue = this.calculateUnrealizedValue(quantity, currentPrice);
    const investedValue = this.calculateTotalInvestment(quantity, averageCost);
    return currentValue.minus(investedValue);
  }
}
