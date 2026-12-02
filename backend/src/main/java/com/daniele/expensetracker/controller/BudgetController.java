package com.daniele.expensetracker.controller;

import com.daniele.expensetracker.dto.BudgetOverviewResponse;
import com.daniele.expensetracker.dto.BudgetRequest;
import com.daniele.expensetracker.dto.BudgetStatusResponse;
import com.daniele.expensetracker.service.BudgetService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.YearMonth;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Budget mensili per categoria. Esposti sotto /api/v1/expenses/budgets così
 * l'API Gateway li inoltra con le stesse regole delle altre rotte delle spese.
 */
@RestController
@RequestMapping("/api/v1/expenses/budgets")
@Tag(name = "Budgets", description = "Budget mensili per categoria e confronto con lo speso")
public class BudgetController {

    private final BudgetService budgetService;

    public BudgetController(BudgetService budgetService) {
        this.budgetService = budgetService;
    }

    @GetMapping
    @Operation(summary = "Stato dei budget nel mese", description = "Per ogni categoria con budget: limite, speso, residuo e percentuale")
    public ResponseEntity<BudgetOverviewResponse> getOverview(
            @Parameter(description = "Mese (YYYY-MM), default mese corrente")
            @RequestParam(required = false) @DateTimeFormat(pattern = "yyyy-MM") YearMonth month,
            @RequestParam(required = false, defaultValue = "false") Boolean splitShared
    ) {
        return ResponseEntity.ok(budgetService.getOverview(month, Boolean.TRUE.equals(splitShared)));
    }

    @PutMapping("/{categoryCode}")
    @Operation(summary = "Imposta o modifica il budget di una categoria")
    public ResponseEntity<BudgetStatusResponse> upsertBudget(
            @PathVariable String categoryCode,
            @Valid @RequestBody BudgetRequest request
    ) {
        return ResponseEntity.ok(budgetService.upsertBudget(categoryCode, request));
    }

    @DeleteMapping("/{categoryCode}")
    @Operation(summary = "Rimuove il budget di una categoria")
    public ResponseEntity<Void> deleteBudget(@PathVariable String categoryCode) {
        budgetService.deleteBudget(categoryCode);
        return ResponseEntity.noContent().build();
    }
}
