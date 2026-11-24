//src/app/features/Paciente/ajustesCuentaPaciente/ajustesCuentaPaciente.ts
import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { NavbarPanelPaciente } from '../../../core/layout/navbarPanelPaciente/navbarPanelPaciente';
import { UsuarioService } from '../../../core/services/usuario';
import { UsuarioDTO } from '../../../core/models/usuarioDTO';
import { KeycloakService } from 'keycloak-angular';

@Component({
  selector: 'app-ajustes-cuenta-paciente',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatIconModule, NavbarPanelPaciente],
  templateUrl: './ajustesCuentaPaciente.html',
  styleUrl: './ajustesCuentaPaciente.css'
})
export class AjustesCuentaPaciente implements OnInit {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private usuarioService = inject(UsuarioService);
  private cdr = inject(ChangeDetectorRef);
  private keycloak = inject(KeycloakService);

  perfilForm!: FormGroup;
  cargando: boolean = false;
  esEditable: boolean = false;
  huboError: boolean = false;
  
  private emailPaciente: string = ''; // Ahora usamos el email
  private idInternoBD: string = '';
  private datosOriginales: any = null;
  paciente: any = null;

  ngOnInit(): void {
    this.perfilForm = this.fb.group({
      nombres: [{ value: '', disabled: true }, Validators.required],
      apellidos: [{ value: '', disabled: true }, Validators.required],
      cedula: [{ value: '', disabled: true }],
      telefono: [{ value: '', disabled: true }, Validators.required],
      // Correo y cédula son de solo lectura: el backend los ignora en PUT /api/usuarios/{id} (ODO-27)
      email: [{ value: '', disabled: true }]
    });

    // Extraemos el email del token de Keycloak
    const tokenParsed = this.keycloak.getKeycloakInstance().tokenParsed;
    this.emailPaciente = tokenParsed?.['email'] || tokenParsed?.['preferred_username'] || '';

    if (this.emailPaciente) {
      this.cargarDatosPerfil();
    } else {
      console.error('No se pudo obtener el email del token');
      this.huboError = true;
    }
  }

  cargarDatosPerfil() {
    this.cargando = true;
    this.huboError = false;

    // Fíjate bien en la ruta: 'buscar-correo' (como está en tu controller)
    this.usuarioService.obtenerPorEmail(this.emailPaciente).subscribe({
      next: (data: any) => {
        this.paciente = data;
        this.datosOriginales = data;
        this.idInternoBD = data.id || '';

        this.perfilForm.patchValue({
          nombres: data.nombres,
          apellidos: data.apellidos,
          cedula: data.cedula,
          telefono: data.telefono,
          email: data.email
        });

        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        console.error('Error al obtener perfil:', err);
        this.cargando = false;
        this.huboError = true;
        this.cdr.detectChanges();
      }
    });
  }

  toggleEdicion() {
    this.esEditable = !this.esEditable;
    
    // Solo se editan estos 3 campos; correo y cédula nunca se habilitan (ODO-27)
    const camposPermitidos = ['nombres', 'apellidos', 'telefono'];
    
    if (this.esEditable) {
      camposPermitidos.forEach(c => this.perfilForm.get(c)?.enable());
    } else {
      // Si cancela la edición, restauramos los datos originales antes de bloquear
      if (this.datosOriginales) {
        this.perfilForm.patchValue({
          nombres: this.datosOriginales.nombres,
          apellidos: this.datosOriginales.apellidos,
          telefono: this.datosOriginales.telefono
        });
      }
      camposPermitidos.forEach(c => this.perfilForm.get(c)?.disable());
    }
  }

  guardarCambios() {
    if (this.perfilForm.invalid) return;
    
    // 1. Activamos carga
    this.cargando = true;
    this.cdr.detectChanges(); // Forzamos mostrar el spinner
    
    // Obtenemos datos editados y combinamos con los originales (incluyendo el rol)
    const valoresEditados = {
      nombres: this.perfilForm.get('nombres')?.value,
      apellidos: this.perfilForm.get('apellidos')?.value,
      telefono: this.perfilForm.get('telefono')?.value
    };

    const payload = {
      ...this.datosOriginales,
      ...valoresEditados
    };

    // 2. Ejecutamos la petición
    this.usuarioService.actualizarUsuario(this.idInternoBD, payload).subscribe({
      next: (data: any) => {
        this.datosOriginales = data;
        this.paciente = data;
        
        this.cargando = false;
        // Volver a solo lectura: toggleEdicion() invierte esEditable, así que parte de true
        this.esEditable = true;
        this.toggleEdicion();
        
        alert('Información actualizada correctamente');
        this.cdr.detectChanges(); 
      },
      error: (err: any) => {
        console.error('Error al actualizar:', err);
        this.cargando = false;
        alert('Error al guardar cambios. Verifica que no haya campos vacíos.');
        this.cdr.detectChanges(); 
      }
    });
  }

  volver() { this.router.navigate(['/paciente/home']); }
}