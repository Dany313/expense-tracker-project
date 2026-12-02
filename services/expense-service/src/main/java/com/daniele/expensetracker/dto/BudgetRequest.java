package com.daniele.expensetracker.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

@Schema(description = "Importo del budget mensile da assegnare a una categoria")
public record BudgetRequest(
        @NotNull(message = "L'importo del budget è obbligatorio")
        @DecimalMin(value = "0.01", message = "Il budget deve essere maggiore di zero")
        @Digits(integer = 10, fraction = 2, message = "Il budget può avere al massimo 2 decimali")
        @Schema(description = "Budget mensile in euro", example = "400.00")
        BigDecimal monthlyAmount,

        @Schema(description = "Budget condiviso: l'importo è il totale di casa (quota personale = metà). "
                + "Se omesso resta il valore attuale (false per un budget nuovo)", example = "true")
        Boolean shared
) {
    public BudgetRequest(BigDecimal monthlyAmount) {
        this(monthlyAmount, null);
    }
}
