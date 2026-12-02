package com.daniele.expensetracker.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.daniele.expensetracker.domain.Category;
import com.daniele.expensetracker.domain.CategoryBudget;
import com.daniele.expensetracker.dto.BudgetOverviewResponse;
import com.daniele.expensetracker.dto.BudgetRequest;
import com.daniele.expensetracker.dto.BudgetStatusResponse;
import com.daniele.expensetracker.dto.BudgetStatusResponse.BudgetHealth;
import com.daniele.expensetracker.dto.ExpenseSummaryResponse;
import com.daniele.expensetracker.exception.ResourceNotFoundException;
import com.daniele.expensetracker.repository.CategoryBudgetRepository;
import com.daniele.expensetracker.repository.CategoryRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class BudgetServiceTest {

    private static final Category SPESA = new Category(UUID.randomUUID(), "SPESA_ALIMENTARE_E_CASA", "Spesa alimentare e casa", null);
    private static final Category SVAGO = new Category(UUID.randomUUID(), "SVAGO", "Svago", null);
    private static final Category VIAGGI = new Category(UUID.randomUUID(), "VIAGGI", "Viaggi", null);

    @Mock
    private CategoryBudgetRepository budgetRepository;
    @Mock
    private CategoryRepository categoryRepository;
    @Mock
    private ExpenseService expenseService;

    private BudgetServiceImpl budgetService;

    @BeforeEach
    void setUp() {
        budgetService = new BudgetServiceImpl(budgetRepository, categoryRepository, expenseService);
    }

    private static ExpenseSummaryResponse summaryWith(Map<String, BigDecimal> byCategory) {
        return new ExpenseSummaryResponse(null, null, 0, BigDecimal.ZERO, BigDecimal.ZERO,
                BigDecimal.ZERO, BigDecimal.ZERO, byCategory, Map.of());
    }

    @Test
    @DisplayName("getOverview confronta budget e speso del mese, ordinando dal più critico")
    void overviewComputesStatusPerCategory() {
        YearMonth month = YearMonth.of(2026, 11);
        when(categoryRepository.findAll()).thenReturn(List.of(SPESA, SVAGO, VIAGGI));
        when(budgetRepository.findAll()).thenReturn(List.of(
                new CategoryBudget("SPESA_ALIMENTARE_E_CASA", new BigDecimal("400.00")),
                new CategoryBudget("SVAGO", new BigDecimal("100.00")),
                new CategoryBudget("VIAGGI", new BigDecimal("200.00"))
        ));
        when(expenseService.getSummary(LocalDate.of(2026, 11, 1), LocalDate.of(2026, 11, 30), true))
                .thenReturn(summaryWith(Map.of(
                        "SPESA_ALIMENTARE_E_CASA", new BigDecimal("340.00"),
                        "SVAGO", new BigDecimal("125.50"),
                        "USCITE_FUORI", new BigDecimal("80.00")
                )));

        BudgetOverviewResponse overview = budgetService.getOverview(month, true);

        assertThat(overview.month()).isEqualTo(month);
        assertThat(overview.budgets()).extracting(BudgetStatusResponse::categoryCode)
                .containsExactly("SVAGO", "SPESA_ALIMENTARE_E_CASA", "VIAGGI");

        BudgetStatusResponse svago = overview.budgets().get(0);
        assertThat(svago.status()).isEqualTo(BudgetHealth.OVER);
        assertThat(svago.percentUsed()).isEqualTo(126);
        assertThat(svago.remainingAmount()).isEqualByComparingTo("-25.50");

        BudgetStatusResponse spesa = overview.budgets().get(1);
        assertThat(spesa.status()).isEqualTo(BudgetHealth.WARNING);
        assertThat(spesa.percentUsed()).isEqualTo(85);

        BudgetStatusResponse viaggi = overview.budgets().get(2);
        assertThat(viaggi.status()).isEqualTo(BudgetHealth.OK);
        assertThat(viaggi.spentAmount()).isEqualByComparingTo("0");
        assertThat(viaggi.categoryDisplayName()).isEqualTo("Viaggi");

        // Le categorie senza budget (USCITE_FUORI) non entrano nei totali
        assertThat(overview.totalBudget()).isEqualByComparingTo("700.00");
        assertThat(overview.totalSpent()).isEqualByComparingTo("465.50");
        assertThat(overview.totalRemaining()).isEqualByComparingTo("234.50");
    }

    @Test
    @DisplayName("upsertBudget crea il budget usando il codice canonico della categoria")
    void upsertCreatesBudget() {
        when(categoryRepository.findByCodeIgnoreCase("svago")).thenReturn(Optional.of(SVAGO));
        when(budgetRepository.findByCategoryCodeIgnoreCase("SVAGO")).thenReturn(Optional.empty());
        when(budgetRepository.save(any(CategoryBudget.class))).thenAnswer(inv -> inv.getArgument(0));
        when(expenseService.getSummary(any(), any(), anyBoolean())).thenReturn(summaryWith(Map.of()));

        BudgetStatusResponse result = budgetService.upsertBudget("svago", new BudgetRequest(new BigDecimal("150")));

        assertThat(result.categoryCode()).isEqualTo("SVAGO");
        assertThat(result.monthlyAmount()).isEqualByComparingTo("150.00");
        assertThat(result.status()).isEqualTo(BudgetHealth.OK);
    }

    @Test
    @DisplayName("upsertBudget aggiorna l'importo di un budget esistente")
    void upsertUpdatesExistingBudget() {
        CategoryBudget existing = new CategoryBudget("SVAGO", new BigDecimal("100.00"));
        when(categoryRepository.findByCodeIgnoreCase("SVAGO")).thenReturn(Optional.of(SVAGO));
        when(budgetRepository.findByCategoryCodeIgnoreCase("SVAGO")).thenReturn(Optional.of(existing));
        when(budgetRepository.save(existing)).thenReturn(existing);
        when(expenseService.getSummary(any(), any(), eq(false)))
                .thenReturn(summaryWith(Map.of("SVAGO", new BigDecimal("60.00"))));

        BudgetStatusResponse result = budgetService.upsertBudget("SVAGO", new BudgetRequest(new BigDecimal("75.00")));

        assertThat(existing.getMonthlyAmount()).isEqualByComparingTo("75.00");
        assertThat(result.percentUsed()).isEqualTo(80);
        assertThat(result.status()).isEqualTo(BudgetHealth.WARNING);
    }

    @Test
    @DisplayName("upsertBudget rifiuta una categoria inesistente")
    void upsertRejectsUnknownCategory() {
        when(categoryRepository.findByCodeIgnoreCase("ANIMALI")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> budgetService.upsertBudget("ANIMALI", new BudgetRequest(BigDecimal.TEN)))
                .isInstanceOf(ResourceNotFoundException.class);
        verify(budgetRepository, never()).save(any());
    }

    @Test
    @DisplayName("deleteBudget restituisce 404 se la categoria non ha un budget")
    void deleteWithoutBudgetFails() {
        when(categoryRepository.findByCodeIgnoreCase("SVAGO")).thenReturn(Optional.of(SVAGO));
        when(budgetRepository.findByCategoryCodeIgnoreCase("SVAGO")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> budgetService.deleteBudget("SVAGO"))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    @DisplayName("Budget condiviso: limite pieno nella vista totale, metà nella vista quota 50%")
    void sharedBudgetHalvesLimitOnlyInSplitView() {
        YearMonth month = YearMonth.of(2026, 11);
        when(categoryRepository.findAll()).thenReturn(List.of(SPESA));
        when(budgetRepository.findAll()).thenReturn(List.of(
                new CategoryBudget("SPESA_ALIMENTARE_E_CASA", new BigDecimal("440.00"), true)));
        when(expenseService.getSummary(LocalDate.of(2026, 11, 1), LocalDate.of(2026, 11, 30), false))
                .thenReturn(summaryWith(Map.of("SPESA_ALIMENTARE_E_CASA", new BigDecimal("300.00"))));
        when(expenseService.getSummary(LocalDate.of(2026, 11, 1), LocalDate.of(2026, 11, 30), true))
                .thenReturn(summaryWith(Map.of("SPESA_ALIMENTARE_E_CASA", new BigDecimal("150.00"))));

        BudgetStatusResponse total = budgetService.getOverview(month, false).budgets().get(0);
        assertThat(total.shared()).isTrue();
        assertThat(total.monthlyAmount()).isEqualByComparingTo("440.00");
        assertThat(total.limitAmount()).isEqualByComparingTo("440.00");
        assertThat(total.percentUsed()).isEqualTo(68);

        BudgetOverviewResponse split = budgetService.getOverview(month, true);
        BudgetStatusResponse mine = split.budgets().get(0);
        assertThat(mine.monthlyAmount()).isEqualByComparingTo("440.00");
        assertThat(mine.limitAmount()).isEqualByComparingTo("220.00");
        assertThat(mine.remainingAmount()).isEqualByComparingTo("70.00");
        assertThat(mine.percentUsed()).isEqualTo(68);
        assertThat(split.totalBudget()).isEqualByComparingTo("220.00");
    }

    @Test
    @DisplayName("Budget personale: il limite non cambia con la vista quota 50%")
    void personalBudgetKeepsLimitInSplitView() {
        when(categoryRepository.findAll()).thenReturn(List.of(SVAGO));
        when(budgetRepository.findAll()).thenReturn(List.of(new CategoryBudget("SVAGO", new BigDecimal("100.00"))));
        when(expenseService.getSummary(any(), any(), eq(true)))
                .thenReturn(summaryWith(Map.of("SVAGO", new BigDecimal("40.00"))));

        BudgetStatusResponse status = budgetService.getOverview(YearMonth.of(2026, 11), true).budgets().get(0);
        assertThat(status.shared()).isFalse();
        assertThat(status.limitAmount()).isEqualByComparingTo("100.00");
    }

    @Test
    @DisplayName("upsertBudget mantiene il flag condiviso se la richiesta non lo specifica")
    void upsertKeepsSharedFlagWhenOmitted() {
        CategoryBudget existing = new CategoryBudget("SPESA_ALIMENTARE_E_CASA", new BigDecimal("400.00"), true);
        when(categoryRepository.findByCodeIgnoreCase("SPESA_ALIMENTARE_E_CASA")).thenReturn(Optional.of(SPESA));
        when(budgetRepository.findByCategoryCodeIgnoreCase("SPESA_ALIMENTARE_E_CASA")).thenReturn(Optional.of(existing));
        when(budgetRepository.save(existing)).thenReturn(existing);
        when(expenseService.getSummary(any(), any(), anyBoolean())).thenReturn(summaryWith(Map.of()));

        budgetService.upsertBudget("SPESA_ALIMENTARE_E_CASA", new BudgetRequest(new BigDecimal("440")));
        assertThat(existing.isShared()).isTrue();

        budgetService.upsertBudget("SPESA_ALIMENTARE_E_CASA", new BudgetRequest(new BigDecimal("440"), false));
        assertThat(existing.isShared()).isFalse();
    }
}
