import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ProductService, Product } from '../../services/product.service';
import { CategoryService, Category } from '../../services/category.service';

@Component({
  selector: 'app-products',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './products.component.html',
  styleUrls: ['./products.component.scss']
})
export class ProductsComponent implements OnInit {
  products: Product[] = [];
  categories: Category[] = [];
  loading = false;
  error = '';
  success = '';
  
  // Pagination
  currentPage = 1;
  limit = 10;
  totalPages = 1;
  totalProducts = 0;
  
  // Filters
  searchTerm = '';
  selectedCategoryId = '';
  sortBy = 'createdAt';
  sortOrder = 'DESC';
  
  // Modal
  showModal = false;
  editingProduct: Product | null = null;
  productForm = {
    name: '',
    price: 0,
    categoryId: 0,
    image: null as File | null
  };
  
  // Bulk upload
  bulkFile: File | null = null;

  constructor(
    private productService: ProductService,
    private categoryService: CategoryService
  ) {}

  ngOnInit(): void {
    this.loadProducts();
    this.loadCategories();
  }

  loadProducts(): void {
    this.loading = true;
    this.productService.getProducts(
      this.currentPage,
      this.limit,
      this.sortBy,
      this.sortOrder,
      this.searchTerm,
      this.selectedCategoryId
    ).subscribe({
      next: (response) => {
        this.products = response.products;
        this.totalProducts = response.pagination.total;
        this.totalPages = response.pagination.totalPages;
        this.loading = false;
      },
      error: (err) => {
        this.error = 'Failed to load products';
        this.loading = false;
      }
    });
  }

  loadCategories(): void {
    this.categoryService.getCategories().subscribe({
      next: (categories) => {
        this.categories = categories;
      },
      error: (err) => {
        this.error = 'Failed to load categories';
      }
    });
  }

  onSearch(): void {
    this.currentPage = 1;
    this.loadProducts();
  }

  onSort(field: string): void {
    if (this.sortBy === field) {
      this.sortOrder = this.sortOrder === 'ASC' ? 'DESC' : 'ASC';
    } else {
      this.sortBy = field;
      this.sortOrder = 'ASC';
    }
    this.loadProducts();
  }

  changePage(page: number): void {
    this.currentPage = page;
    this.loadProducts();
  }

  openCreateModal(): void {
    this.editingProduct = null;
    this.productForm = { name: '', price: 0, categoryId: 0, image: null };
    this.showModal = true;
  }

  openEditModal(product: Product): void {
    this.editingProduct = product;
    this.productForm = {
      name: product.name,
      price: product.price,
      categoryId: product.categoryId,
      image: null
    };
    this.showModal = true;
  }

  closeModal(): void {
    this.showModal = false;
    this.editingProduct = null;
  }

  onFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      this.productForm.image = file;
    }
  }

  onSubmit(): void {
    const formData = new FormData();
    formData.append('name', this.productForm.name);
    formData.append('price', this.productForm.price.toString());
    formData.append('categoryId', this.productForm.categoryId.toString());
    if (this.productForm.image) {
      formData.append('image', this.productForm.image);
    }

    if (this.editingProduct) {
      this.productService.updateProduct(this.editingProduct.id, formData).subscribe({
        next: () => {
          this.success = 'Product updated successfully';
          this.closeModal();
          this.loadProducts();
        },
        error: (err) => {
          this.error = err.error?.message || 'Failed to update product';
        }
      });
    } else {
      this.productService.createProduct(formData).subscribe({
        next: () => {
          this.success = 'Product created successfully';
          this.closeModal();
          this.loadProducts();
        },
        error: (err) => {
          this.error = err.error?.message || 'Failed to create product';
        }
      });
    }
  }

  deleteProduct(id: number): void {
    if (confirm('Are you sure you want to delete this product?')) {
      this.productService.deleteProduct(id).subscribe({
        next: () => {
          this.success = 'Product deleted successfully';
          this.loadProducts();
        },
        error: (err) => {
          this.error = 'Failed to delete product';
        }
      });
    }
  }

  onBulkFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      this.bulkFile = file;
    }
  }

  uploadBulk(): void {
    if (!this.bulkFile) {
      this.error = 'Please select a CSV file';
      return;
    }

    this.loading = true;
    this.productService.bulkUpload(this.bulkFile).subscribe({
      next: (response) => {
        this.success = `Bulk upload completed: ${response.success} products uploaded`;
        this.bulkFile = null;
        this.loadProducts();
        this.loading = false;
      },
      error: (err) => {
        this.error = 'Bulk upload failed';
        this.loading = false;
      }
    });
  }

  downloadCSV(): void {
    this.productService.downloadCSV().subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'products-report.csv';
        a.click();
        window.URL.revokeObjectURL(url);
      },
      error: (err) => {
        this.error = 'Failed to download CSV';
      }
    });
  }

  downloadXLSX(): void {
    this.productService.downloadXLSX().subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'products-report.xlsx';
        a.click();
        window.URL.revokeObjectURL(url);
      },
      error: (err) => {
        this.error = 'Failed to download XLSX';
      }
    });
  }
}
