package com.daniele.expensetracker.service;

import com.daniele.expensetracker.dto.BudgetOverviewResponse;
import com.daniele.expensetracker.dto.BudgetRequest;
import com.daniele.expensetracker.dto.BudgetStatusResponse;
import java.time.YearMonth;

public interface BudgetService {

    BudgetOverviewResponse getOverview(YearMonth month, boolean splitShared);

    BudgetStatusResponse upsertBudget(String categoryCode, BudgetRequest request);

    void deleteBudget(String categoryCode);
}
