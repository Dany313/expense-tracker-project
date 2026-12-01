package com.daniele.expensetracker.repository;

import com.daniele.expensetracker.domain.CategoryBudget;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface CategoryBudgetRepository extends JpaRepository<CategoryBudget, UUID> {

    Optional<CategoryBudget> findByCategoryCodeIgnoreCase(String categoryCode);
}
