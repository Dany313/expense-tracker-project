package com.daniele.expensetracker.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.List;

@Schema(description = "Riepilogo dei budget di categoria per un mese")
public record BudgetOverviewResponse(
        @Schema(description = "Mese di riferimento (YYYY-MM)", example = "2026-12")
        YearMonth month,
        @Schema(description = "Somma dei limiti effettivi (limitAmount)")
        BigDecimal totalBudget,
        @Schema(description = "Speso nel mese nelle sole categorie con budget")
        BigDecimal totalSpent,
        BigDecimal totalRemaining,
        List<BudgetStatusResponse> budgets
) {
}
