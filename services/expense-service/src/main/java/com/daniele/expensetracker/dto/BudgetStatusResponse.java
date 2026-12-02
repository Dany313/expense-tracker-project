package com.daniele.expensetracker.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;

@Schema(description = "Stato di un budget di categoria nel mese richiesto")
public record BudgetStatusResponse(
        String categoryCode,
        String categoryDisplayName,
        @Schema(description = "Importo impostato (per i budget condivisi è il totale di casa)")
        BigDecimal monthlyAmount,
        boolean shared,
        @Schema(description = "Limite usato nel confronto: metà dell'importo se il budget è condiviso e splitShared=true")
        BigDecimal limitAmount,
        BigDecimal spentAmount,
        @Schema(description = "Budget residuo: negativo se sforato")
        BigDecimal remainingAmount,
        @Schema(description = "Percentuale usata, può superare 100")
        int percentUsed,
        @Schema(description = "OK (< 80%), WARNING (80-99%), OVER (>= 100%)")
        BudgetHealth status
) {
    public enum BudgetHealth {
        OK, WARNING, OVER
    }
}
