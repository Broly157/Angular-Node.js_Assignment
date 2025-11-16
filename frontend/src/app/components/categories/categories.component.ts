import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CategoryService, Category } from '../../services/category.service';

@Component({
  selector: 'app-categories',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="categories-container">
      <h2>Categories Management</h2>

      <div *ngIf="error" class="alert alert-danger">{{ error }}</div>
      <div *ngIf="success" class="alert alert-success">{{ success }}</div>

      <button class="btn btn-primary" (click)="openCreateModal()">Add Category</button>

      <div *ngIf="loading" class="loading">Loading...</div>

      <table class="table" *ngIf="!loading">
        <thead>
          <tr>
            <th>ID</th>
            <th>Name</th>
            <th>Unique ID</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let category of categories">
            <td>{{ category.id }}</td>
            <td>{{ category.name }}</td>
            <td>{{ category.uniqueId }}</td>
            <td>
              <button class="btn btn-secondary" (click)="openEditModal(category)">Edit</button>
              <button class="btn btn-danger" (click)="deleteCategory(category.id)">Delete</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="modal" *ngIf="showModal">
      <div class="modal-content">
        <h3>{{ editingCategory ? 'Edit Category' : 'Create Category' }}</h3>
        <form (ngSubmit)="onSubmit()">
          <div class="form-group">
            <label>Category Name</label>
            <input type="text" class="form-control" [(ngModel)]="categoryName" name="name" required>
          </div>
          <div class="modal-actions">
            <button type="submit" class="btn btn-primary">Save</button>
            <button type="button" class="btn btn-secondary" (click)="closeModal()">Cancel</button>
          </div>
        </form>
      </div>
    </div>
  `,
  styles: [`
    .categories-container {
      padding: 20px;
    }
    .btn {
      margin-bottom: 20px;
      margin-right: 10px;
    }
    .modal {
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background-color: rgba(0, 0, 0, 0.5);
      display: flex;
      justify-content: center;
      align-items: center;
      z-index: 1000;
    }
    .modal-content {
      background: white;
      padding: 30px;
      border-radius: 8px;
      width: 90%;
      max-width: 500px;
    }
    .modal-content h3 {
      margin-bottom: 20px;
    }
    .modal-actions {
      display: flex;
      gap: 10px;
      margin-top: 20px;
    }
    .table td button {
      margin-right: 5px;
    }
  `]
})
export class CategoriesComponent implements OnInit {
  categories: Category[] = [];
  loading = false;
  error = '';
  success = '';
  showModal = false;
  editingCategory: Category | null = null;
  categoryName = '';

  constructor(private categoryService: CategoryService) {}

  ngOnInit(): void {
    this.loadCategories();
  }

  loadCategories(): void {
    this.loading = true;
    this.categoryService.getCategories().subscribe({
      next: (categories) => {
        this.categories = categories;
        this.loading = false;
      },
      error: (err) => {
        this.error = 'Failed to load categories';
        this.loading = false;
      }
    });
  }

  openCreateModal(): void {
    this.editingCategory = null;
    this.categoryName = '';
    this.showModal = true;
  }

  openEditModal(category: Category): void {
    this.editingCategory = category;
    this.categoryName = category.name;
    this.showModal = true;
  }

  closeModal(): void {
    this.showModal = false;
    this.editingCategory = null;
  }

  onSubmit(): void {
    if (this.editingCategory) {
      this.categoryService.updateCategory(this.editingCategory.id, this.categoryName).subscribe({
        next: () => {
          this.success = 'Category updated successfully';
          this.closeModal();
          this.loadCategories();
        },
        error: (err) => {
          this.error = err.error?.message || 'Failed to update category';
        }
      });
    } else {
      this.categoryService.createCategory(this.categoryName).subscribe({
        next: () => {
          this.success = 'Category created successfully';
          this.closeModal();
          this.loadCategories();
        },
        error: (err) => {
          this.error = err.error?.message || 'Failed to create category';
        }
      });
    }
  }

  deleteCategory(id: number): void {
    if (confirm('Are you sure you want to delete this category?')) {
      this.categoryService.deleteCategory(id).subscribe({
        next: () => {
          this.success = 'Category deleted successfully';
          this.loadCategories();
        },
        error: (err) => {
          this.error = 'Failed to delete category';
        }
      });
    }
  }
}
