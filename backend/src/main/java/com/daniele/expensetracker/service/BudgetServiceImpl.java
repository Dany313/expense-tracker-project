package com.daniele.expensetracker.service;

import com.daniele.expensetracker.domain.Category;
import com.daniele.expensetracker.domain.CategoryBudget;
import com.daniele.expensetracker.dto.BudgetOverviewResponse;
import com.daniele.expensetracker.dto.BudgetRequest;
import com.daniele.expensetracker.dto.BudgetStatusResponse;
import com.daniele.expensetracker.dto.BudgetStatusResponse.BudgetHealth;
import com.daniele.expensetracker.exception.ResourceNotFoundException;
import com.daniele.expensetracker.repository.CategoryBudgetRepository;
import com.daniele.expensetracker.repository.CategoryRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.YearMonth;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class BudgetServiceImpl implements BudgetService {

    static final int WARNING_THRESHOLD_PERCENT = 80;

    private final CategoryBudgetRepository budgetRepository;
    private final CategoryRepository categoryRepository;
    private final ExpenseService expenseService;

    public BudgetServiceImpl(
            CategoryBudgetRepository budgetRepository,
            CategoryRepository categoryRepository,
            ExpenseService expenseService
    ) {
        this.budgetRepository = budgetRepository;
        this.categoryRepository = categoryRepository;
        this.expenseService = expenseService;
    }

    @Override
    public BudgetOverviewResponse getOverview(YearMonth month, boolean splitShared) {
        YearMonth target = month != null ? month : YearMonth.now();
        Map<String, BigDecimal> spentByCategory = spentByCategory(target, splitShared);
        Map<String, String> displayNames = categoryRepository.findAll().stream()
                .collect(Collectors.toMap(Category::getCode, Category::getDisplayName, (a, b) -> a));

        List<BudgetStatusResponse> statuses = budgetRepository.findAll().stream()
                .map(budget -> toStatus(budget, displayNames, spentByCategory, splitShared))
                .sorted(Comparator.comparingInt(BudgetStatusResponse::percentUsed).reversed()
                        .thenComparing(BudgetStatusResponse::categoryDisplayName))
                .toList();

        BigDecimal totalBudget = sum(statuses, BudgetStatusResponse::limitAmount);
        BigDecimal totalSpent = sum(statuses, BudgetStatusResponse::spentAmount);
        return new BudgetOverviewResponse(
                target,
                totalBudget,
                totalSpent,
                totalBudget.subtract(totalSpent),
                statuses
        );
    }

    @Override
    @Transactional
    public BudgetStatusResponse upsertBudget(String categoryCode, BudgetRequest request) {
        Category category = findCategory(categoryCode);
        BigDecimal amount = request.monthlyAmount().setScale(2, RoundingMode.HALF_UP);

        CategoryBudget budget = budgetRepository.findByCategoryCodeIgnoreCase(category.getCode())
                .orElseGet(() -> new CategoryBudget(category.getCode(), amount));
        budget.setMonthlyAmount(amount);
        if (request.shared() != null) {
            budget.setShared(request.shared());
        }
        CategoryBudget saved = budgetRepository.save(budget);

        return toStatus(
                saved,
                Map.of(category.getCode(), category.getDisplayName()),
                spentByCategory(YearMonth.now(), false),
                false
        );
    }

    @Override
    @Transactional
    public void deleteBudget(String categoryCode) {
        Category category = findCategory(categoryCode);
        CategoryBudget budget = budgetRepository.findByCategoryCodeIgnoreCase(category.getCode())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Nessun budget impostato per la categoria: " + category.getCode()));
        budgetRepository.delete(budget);
    }

    private Category findCategory(String categoryCode) {
        if (categoryCode == null || categoryCode.isBlank()) {
            throw new IllegalArgumentException("Il codice categoria non può essere vuoto");
        }
        return categoryRepository.findByCodeIgnoreCase(categoryCode.trim())
                .orElseThrow(() -> new ResourceNotFoundException("Categoria non trovata con codice: " + categoryCode));
    }

    private Map<String, BigDecimal> spentByCategory(YearMonth month, boolean splitShared) {
        return expenseService
                .getSummary(month.atDay(1), month.atEndOfMonth(), splitShared)
                .amountByCategory();
    }

    static BudgetStatusResponse toStatus(
            CategoryBudget budget,
            Map<String, String> displayNames,
            Map<String, BigDecimal> spentByCategory,
            boolean splitShared
    ) {
        String code = budget.getCategoryCode();
        BigDecimal amount = budget.getMonthlyAmount();
        // Budget condiviso nella vista "mia quota": il limite è la metà del totale di casa.
        // Lo speso segue già la stessa vista (spese condivise dimezzate con splitShared).
        BigDecimal limit = budget.isShared() && splitShared
                ? amount.divide(BigDecimal.valueOf(2), 2, RoundingMode.HALF_UP)
                : amount;
        BigDecimal spent = spentByCategory.getOrDefault(code, BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        int percent = spent.multiply(BigDecimal.valueOf(100))
                .divide(limit, 0, RoundingMode.HALF_UP)
                .intValue();
        BudgetHealth health = percent >= 100 ? BudgetHealth.OVER
                : percent >= WARNING_THRESHOLD_PERCENT ? BudgetHealth.WARNING
                : BudgetHealth.OK;

        return new BudgetStatusResponse(
                code,
                displayNames.getOrDefault(code, code),
                amount,
                budget.isShared(),
                limit,
                spent,
                limit.subtract(spent),
                percent,
                health
        );
    }

    private static BigDecimal sum(List<BudgetStatusResponse> items, Function<BudgetStatusResponse, BigDecimal> field) {
        return items.stream().map(field).reduce(BigDecimal.ZERO, BigDecimal::add);
    }
}
