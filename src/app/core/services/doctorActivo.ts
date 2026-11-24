// src/app/core/services/doctorActivo.ts
// ODO-46 / UAT-01: resuelve de qué doctor es la agenda que se gestiona.
// DOCTOR → él mismo (sub del token, como hasta ahora).
// ASISTENTE → el doctor elegido; por defecto el primero de /api/usuarios/lista/doctores
// (el consultorio tiene un solo doctor). El backend acepta id de BD o de Keycloak (UsuarioActual.resolver).
import { Injectable, inject } from '@angular/core';
import { Observable, of, map, shareReplay } from 'rxjs';
import { AuthService } from './auth';
import { UsuarioService } from './usuario';

export interface DoctorResumen {
  id: string;
  nombres: string;
  apellidos: string;
}

@Injectable({ providedIn: 'root' })
export class DoctorActivoService {
  private auth = inject(AuthService);
  private usuarioService = inject(UsuarioService);

  private doctores$?: Observable<DoctorResumen[]>;
  private idSeleccionado: string | null = null;

  esDoctor(): boolean {
    return this.auth.obtenerRolesUsuario().includes('DOCTOR');
  }

  /** ASISTENTE sin rol DOCTOR: gestiona la agenda de otro. */
  esAsistente(): boolean {
    const roles = this.auth.obtenerRolesUsuario();
    return roles.includes('ASISTENTE') && !roles.includes('DOCTOR');
  }

  listarDoctores(): Observable<DoctorResumen[]> {
    if (!this.doctores$) {
      this.doctores$ = this.usuarioService.obtenerListaDoctores().pipe(shareReplay(1));
    }
    return this.doctores$;
  }

  /** Id del doctor cuya agenda, horarios y citas se gestionan. Cadena vacía si no hay ninguno. */
  idDoctor(): Observable<string> {
    if (!this.esAsistente()) {
      return of(this.auth.obtenerIdUsuarioLogueado());
    }
    if (this.idSeleccionado) {
      return of(this.idSeleccionado);
    }
    return this.listarDoctores().pipe(
      map(lista => {
        this.idSeleccionado = lista?.[0]?.id ?? null;
        return this.idSeleccionado ?? '';
      })
    );
  }

  seleccionarDoctor(id: string): void {
    this.idSeleccionado = id;
  }
}
