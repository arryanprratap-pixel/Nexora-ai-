import { buildProjectZipBlob } from './projectFileTree';
import type { StudioScriptFile, UniversalProjectState } from '../types/nexora';

function sanitizeIdentifier(raw: string, fallback = 'NexoraGame'): string {
  const cleaned = (raw || '')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join('');
  if (!cleaned || /^[0-9]/.test(cleaned)) return fallback;
  return cleaned.slice(0, 32);
}

function hexToRgb01(hex?: string, fallback: [number, number, number] = [0.22, 0.74, 0.97]): [string, string, string] {
  const match = (hex || '').trim().match(/^#?([0-9a-fA-F]{6})$/);
  if (!match) return [fallback[0].toFixed(2), fallback[1].toFixed(2), fallback[2].toFixed(2)];
  const n = parseInt(match[1], 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  return [r.toFixed(2), g.toFixed(2), b.toFixed(2)];
}

export function buildUnityProjectFiles(
  state: UniversalProjectState,
  customTitle?: string
): StudioScriptFile[] {
  const title = (customTitle || state.title || 'NEXORA 3D Project').trim();
  const safeProj = sanitizeIdentifier(title, 'NexoraWorld');
  const [pr, pg, pb] = hexToRgb01(state.primaryColor, [0.15, 0.48, 0.95]);
  const [ar, ag, ab] = hexToRgb01(state.accentColor, [0.14, 0.83, 0.93]);
  const speed = Math.max(4, Math.min(28, Number(state.playerSpeed) || 12));
  const enemyCount = Math.max(0, Math.min(24, Number(state.enemyCount) || 6));
  const camDistance = state.cameraView === 'First-Person' ? 0.0 : state.cameraView === 'Isometric 3D' ? 14.0 : state.cameraView === 'Chase Cam' ? 8.2 : 6.6;
  const camHeight = state.cameraView === 'First-Person' ? 1.72 : state.cameraView === 'Isometric 3D' ? 12.5 : 3.2;

  const playerCs = `using UnityEngine;

namespace ${safeProj}.Gameplay
{
    [RequireComponent(typeof(CharacterController))]
    public class PlayerController : MonoBehaviour
    {
        [Header("Movement & Physics")]
        public float moveSpeed = ${speed.toFixed(1)}f;
        public float sprintMultiplier = 1.55f;
        public float jumpHeight = 2.2f;
        public float gravity = -24.0f;
        public float turnSmoothTime = 0.09f;
        public float worldHalfExtent = 60.0f;

        [Header("Mobile Touch Input")]
        public Vector2 virtualMoveInput;
        public bool virtualJumpQueued;
        public bool virtualSprintHeld;

        private CharacterController _controller;
        private Transform _cameraTransform;
        private Vector3 _velocity;
        private float _turnVelocity;
        private float _coyoteTimer;
        private bool _isGrounded;

        private void Awake()
        {
            _controller = GetComponent<CharacterController>();
            if (Camera.main != null)
            {
                _cameraTransform = Camera.main.transform;
            }
            Application.targetFrameRate = 60;
            QualitySettings.vSyncCount = 0;
        }

        private void Update()
        {
            float dt = Mathf.Min(Time.deltaTime, 0.05f);
            _isGrounded = _controller.isGrounded;
            if (_isGrounded)
            {
                _coyoteTimer = 0.12f;
                if (_velocity.y < 0f) _velocity.y = -2.0f;
            }
            else
            {
                _coyoteTimer = Mathf.Max(0f, _coyoteTimer - dt);
            }

            float h = Input.GetAxisRaw("Horizontal") + virtualMoveInput.x;
            float v = Input.GetAxisRaw("Vertical") + virtualMoveInput.y;
            Vector3 inputDir = Vector3.ClampMagnitude(new Vector3(h, 0f, v), 1f);

            bool sprinting = Input.GetKey(KeyCode.LeftShift) || Input.GetKey(KeyCode.RightShift) || virtualSprintHeld;
            float targetSpeed = moveSpeed * (sprinting ? sprintMultiplier : 1.0f);

            if (inputDir.sqrMagnitude > 0.0025f)
            {
                float camYaw = _cameraTransform != null ? _cameraTransform.eulerAngles.y : 0f;
                float targetAngle = Mathf.Atan2(inputDir.x, inputDir.z) * Mathf.Rad2Deg + camYaw;
                float smoothAngle = Mathf.SmoothDampAngle(transform.eulerAngles.y, targetAngle, ref _turnVelocity, turnSmoothTime);
                transform.rotation = Quaternion.Euler(0f, smoothAngle, 0f);

                Vector3 moveDir = Quaternion.Euler(0f, targetAngle, 0f) * Vector3.forward;
                _controller.Move(moveDir.normalized * (targetSpeed * inputDir.magnitude * dt));
            }

            bool jumpPressed = Input.GetButtonDown("Jump") || virtualJumpQueued;
            virtualJumpQueued = false;
            if (jumpPressed && _coyoteTimer > 0f)
            {
                _velocity.y = Mathf.Sqrt(jumpHeight * -2.0f * gravity);
                _coyoteTimer = 0f;
                GameManager.Instance?.PlayTone(440f, 0.11f);
            }

            _velocity.y += gravity * dt;
            _controller.Move(_velocity * dt);

            Vector3 clamped = transform.position;
            clamped.x = Mathf.Clamp(clamped.x, -worldHalfExtent, worldHalfExtent);
            clamped.z = Mathf.Clamp(clamped.z, -worldHalfExtent, worldHalfExtent);
            transform.position = clamped;

            if (GameManager.Instance != null)
            {
                Vector3 flatVel = _controller.velocity;
                flatVel.y = 0f;
                GameManager.Instance.UpdateSpeed(flatVel.magnitude);
            }
        }

        private void OnTriggerEnter(Collider other)
        {
            if (other.CompareTag("Collectible"))
            {
                other.gameObject.SetActive(false);
                GameManager.Instance?.AddScore(100);
            }
            else if (other.CompareTag("Hazard"))
            {
                GameManager.Instance?.ApplyDamage(15);
            }
        }
    }
}
`;

  const cameraCs = `using UnityEngine;

namespace ${safeProj}.Gameplay
{
    public class SmoothFollowCamera : MonoBehaviour
    {
        public Transform target;
        public float distance = ${camDistance.toFixed(2)}f;
        public float height = ${camHeight.toFixed(2)}f;
        public float smoothTime = 0.14f;
        public float orbitSensitivity = 3.2f;
        public LayerMask collisionLayers = ~0;
        public bool isFirstPerson = ${state.cameraView === 'First-Person' ? 'true' : 'false'};
        public bool isIsometric = ${state.cameraView === 'Isometric 3D' ? 'true' : 'false'};

        private float _yaw;
        private float _pitch = 18.0f;
        private Vector3 _smoothVelocity;

        private void LateUpdate()
        {
            if (target == null) return;

            if (!isIsometric && (Input.GetMouseButton(1) || Input.touchCount == 1))
            {
                if (Input.touchCount == 1 && Input.GetTouch(0).phase == TouchPhase.Moved)
                {
                    Vector2 delta = Input.GetTouch(0).deltaPosition;
                    _yaw += delta.x * orbitSensitivity * 0.06f;
                    _pitch = Mathf.Clamp(_pitch - delta.y * orbitSensitivity * 0.04f, -12f, 58f);
                }
                else
                {
                    _yaw += Input.GetAxis("Mouse X") * orbitSensitivity;
                    _pitch = Mathf.Clamp(_pitch - Input.GetAxis("Mouse Y") * orbitSensitivity, -12f, 58f);
                }
            }

            if (isFirstPerson)
            {
                Vector3 fpPos = target.position + Vector3.up * height;
                transform.position = Vector3.SmoothDamp(transform.position, fpPos, ref _smoothVelocity, 0.04f);
                transform.rotation = Quaternion.Euler(_pitch, _yaw, 0f);
                return;
            }

            Quaternion rot = isIsometric ? Quaternion.Euler(42f, 45f, 0f) : Quaternion.Euler(_pitch, _yaw, 0f);
            Vector3 desiredOffset = rot * new Vector3(0f, 0f, -distance);
            Vector3 pivot = target.position + Vector3.up * height;
            Vector3 desiredPos = pivot + desiredOffset;

            if (Physics.Linecast(pivot, desiredPos, out RaycastHit hit, collisionLayers, QueryTriggerInteraction.Ignore))
            {
                desiredPos = hit.point + hit.normal * 0.35f;
            }

            transform.position = Vector3.SmoothDamp(transform.position, desiredPos, ref _smoothVelocity, smoothTime);
            transform.LookAt(target.position + Vector3.up * 1.35f);
        }
    }
}
`;

  const managerCs = `using UnityEngine;
using UnityEngine.SceneManagement;

namespace ${safeProj}.Gameplay
{
    public class GameManager : MonoBehaviour
    {
        public static GameManager Instance { get; private set; }

        [Header("Session State")]
        public int score;
        public int combo = 1;
        public int health = 100;
        public float currentSpeed;
        public float comboWindowSeconds = 4.0f;
        public bool isGameOver;

        private float _comboTimer;
        private AudioSource _audio;

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;
            _audio = gameObject.AddComponent<AudioSource>();
            _audio.playOnAwake = false;
        }

        private void Update()
        {
            if (_comboTimer > 0f)
            {
                _comboTimer -= Time.deltaTime;
                if (_comboTimer <= 0f) combo = 1;
            }
            if (isGameOver && Input.GetKeyDown(KeyCode.R))
            {
                RestartScene();
            }
        }

        public void AddScore(int basePoints)
        {
            if (isGameOver) return;
            score += basePoints * combo;
            combo = Mathf.Min(8, combo + 1);
            _comboTimer = comboWindowSeconds;
            PlayTone(520f + combo * 45f, 0.14f);
        }

        public void UpdateSpeed(float speed)
        {
            currentSpeed = speed;
        }

        public void ApplyDamage(int amount)
        {
            if (isGameOver) return;
            health = Mathf.Max(0, health - amount);
            combo = 1;
            PlayTone(160f, 0.22f);
            if (health <= 0)
            {
                isGameOver = true;
            }
        }

        public void RestartScene()
        {
            SceneManager.LoadScene(SceneManager.GetActiveScene().buildIndex);
        }

        public void PlayTone(float frequency, float duration)
        {
            int sampleRate = 44100;
            int samples = Mathf.Max(64, Mathf.RoundToInt(sampleRate * duration));
            float[] data = new float[samples];
            for (int i = 0; i < samples; i++)
            {
                float t = (float)i / sampleRate;
                float env = Mathf.Exp(-t * 14f);
                data[i] = Mathf.Sin(2f * Mathf.PI * frequency * t) * env * 0.22f;
            }
            AudioClip clip = AudioClip.Create("NexoraTone", samples, 1, sampleRate, false);
            clip.SetData(data, 0);
            _audio.PlayOneShot(clip);
        }

        private void OnGUI()
        {
            GUIStyle style = new GUIStyle(GUI.skin.box) { fontSize = 18, alignment = TextAnchor.MiddleLeft };
            GUI.Box(new Rect(18, 18, 250, 86), $"  ${title.replace(/"/g, '')}\\n  Score: {score}  (x{combo})\\n  HP: {health}%  ·  {currentSpeed:0.0} m/s", style);
            if (isGameOver)
            {
                if (GUI.Button(new Rect(Screen.width * 0.5f - 100, Screen.height * 0.5f - 28, 200, 56), "Play Again (R)"))
                {
                    RestartScene();
                }
            }
        }
    }
}
`;

  const editorCs = `#if UNITY_EDITOR
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using ${safeProj}.Gameplay;

namespace ${safeProj}.EditorTools
{
    public static class NexoraSceneBuilderEditor
    {
        [MenuItem("NEXORA/Build ${safeProj} Scene")]
        public static void BuildScene()
        {
            var scene = EditorSceneManager.NewScene(NewSceneSetup.DefaultGameObjects, NewSceneMode.Single);

            // Render settings & atmosphere
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.ExponentialSquared;
            RenderSettings.fogDensity = 0.0085f;
            RenderSettings.fogColor = new Color(0.08f, 0.12f, 0.22f);

            var primaryMat = CreatePbrMaterial(new Color(${pr}f, ${pg}f, ${pb}f), 0.72f, 0.45f);
            var accentMat = CreatePbrMaterial(new Color(${ar}f, ${ag}f, ${ab}f), 0.85f, 0.25f, true);
            var groundMat = CreatePbrMaterial(new Color(0.14f, 0.18f, 0.24f), 0.12f, 0.08f);

            // Grounded world arena
            var ground = GameObject.CreatePrimitive(PrimitiveType.Plane);
            ground.name = "WorldGround";
            ground.transform.localScale = new Vector3(14f, 1f, 14f);
            ground.GetComponent<Renderer>().sharedMaterial = groundMat;

            // Sculpted landmarks
            for (int i = 0; i < 16; i++)
            {
                float angle = (i / 16f) * Mathf.PI * 2f;
                float radius = 16f + (i % 3) * 10f;
                var pillar = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                pillar.name = $"Landmark_{i + 1}";
                float h = 4f + (i % 4) * 2.5f;
                pillar.transform.position = new Vector3(Mathf.Cos(angle) * radius, h * 0.5f, Mathf.Sin(angle) * radius);
                pillar.transform.localScale = new Vector3(1.8f, h * 0.5f, 1.8f);
                pillar.GetComponent<Renderer>().sharedMaterial = primaryMat;
            }

            // Collectibles
            for (int i = 0; i < 12; i++)
            {
                float angle = (i / 12f) * Mathf.PI * 2f + 0.2f;
                float radius = 10f + (i % 2) * 8f;
                var orb = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                orb.name = $"Collectible_{i + 1}";
                orb.tag = "Collectible";
                orb.transform.position = new Vector3(Mathf.Cos(angle) * radius, 1.4f, Mathf.Sin(angle) * radius);
                orb.transform.localScale = Vector3.one * 0.85f;
                orb.GetComponent<Collider>().isTrigger = true;
                orb.GetComponent<Renderer>().sharedMaterial = accentMat;
            }

            // Player hero rig
            var player = GameObject.CreatePrimitive(PrimitiveType.Capsule);
            player.name = "NexoraPlayer";
            player.transform.position = new Vector3(0f, 1.1f, 0f);
            Object.DestroyImmediate(player.GetComponent<CapsuleCollider>());
            var cc = player.AddComponent<CharacterController>();
            cc.height = 2.0f;
            cc.radius = 0.45f;
            player.AddComponent<PlayerController>();
            player.GetComponent<Renderer>().sharedMaterial = primaryMat;

            // Manager & camera rig
            var manager = new GameObject("GameManager");
            manager.AddComponent<GameManager>();

            var mainCam = Camera.main;
            if (mainCam != null)
            {
                var follow = mainCam.gameObject.AddComponent<SmoothFollowCamera>();
                follow.target = player.transform;
                mainCam.transform.position = new Vector3(0f, ${camHeight.toFixed(1)}f, -${Math.max(4, camDistance).toFixed(1)}f);
                mainCam.transform.LookAt(player.transform.position + Vector3.up * 1.2f);
            }

            EditorSceneManager.MarkSceneDirty(scene);
            Debug.Log("[NEXORA AI] Scene built successfully for ${title.replace(/"/g, '')}. Press Play to test!");
        }

        private static Material CreatePbrMaterial(Color baseColor, float smoothness, float metallic, bool emissive = false)
        {
            Shader shader = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");
            var mat = new Material(shader) { color = baseColor };
            mat.SetFloat("_Smoothness", smoothness);
            mat.SetFloat("_Metallic", metallic);
            if (emissive)
            {
                mat.EnableKeyword("_EMISSION");
                mat.SetColor("_EmissionColor", baseColor * 1.4f);
            }
            return mat;
        }
    }
}
#endif
`;

  const manifestJson = JSON.stringify(
    {
      dependencies: {
        'com.unity.render-pipelines.universal': '17.0.3',
        'com.unity.inputsystem': '1.11.2',
        'com.unity.ugui': '2.0.0',
        'com.unity.modules.physics': '1.0.0',
        'com.unity.modules.audio': '1.0.0',
      },
    },
    null,
    2
  );

  const blueprintJson = JSON.stringify(
    {
      engine: 'unity',
      pipeline: 'URP',
      title,
      category: state.category,
      subArchetype: state.subArchetype || state.category,
      biome: state.worldBiome || 'city',
      themeMode: state.themeMode,
      cameraView: state.cameraView,
      difficulty: state.difficulty,
      playerSpeed: speed,
      enemyCount,
      primaryColor: state.primaryColor,
      accentColor: state.accentColor,
      generatedBy: 'NEXORA AI Studio',
    },
    null,
    2
  );

  const readmeMd = `# ${title} — Unity 6 / URP Project Setup

## Quick Start (Under 2 Minutes)
1. Open **Unity Hub** and create a new **3D (URP)** project (Unity 2022.3 LTS or Unity 6 recommended).
2. Extract this ZIP into your Unity project root (merging \`Assets/\` and \`ProjectSettings/\`).
3. Wait for Unity to compile scripts.
4. In the top menu bar, click **NEXORA → Build ${safeProj} Scene**.
5. Create a Tag named \`Collectible\` and \`Hazard\` in **Edit → Project Settings → Tags and Layers**.
6. Press **Play** to test immediately at 60 FPS!

## Android / Google Play Store Export
1. Open **File → Build Profiles → Android**.
2. Set Scripting Backend to **IL2CPP** and check **ARM64**.
3. Enable **Build App Bundle (Google Play)** and generate your signed \`.aab\`.
4. Recommended graphics API: **Vulkan** with OpenGLES3 fallback.

## Included Files
- \`Assets/Scripts/PlayerController.cs\` — Smooth delta-time CharacterController + mobile touch hooks
- \`Assets/Scripts/SmoothFollowCamera.cs\` — Damped ${state.cameraView} camera with wall collision
- \`Assets/Scripts/GameManager.cs\` — Scoring, combos, procedural Web Audio-style AudioClip SFX & HUD
- \`Assets/Editor/NexoraSceneBuilderEditor.cs\` — One-click scene generator for Unity Editor
- \`Packages/manifest.json\` — URP & Input System package dependencies
- \`ProjectSettings/NexoraBlueprint.json\` — Scene tuning blueprint
`;

  return [
    { path: 'Assets/Scripts/PlayerController.cs', language: 'csharp', content: playerCs },
    { path: 'Assets/Scripts/SmoothFollowCamera.cs', language: 'csharp', content: cameraCs },
    { path: 'Assets/Scripts/GameManager.cs', language: 'csharp', content: managerCs },
    { path: 'Assets/Editor/NexoraSceneBuilderEditor.cs', language: 'csharp', content: editorCs },
    { path: 'Packages/manifest.json', language: 'json', content: manifestJson },
    { path: 'ProjectSettings/NexoraBlueprint.json', language: 'json', content: blueprintJson },
    { path: 'README_UNITY_SETUP.md', language: 'markdown', content: readmeMd },
  ];
}

export function buildUnreal5ProjectFiles(
  state: UniversalProjectState,
  customTitle?: string
): StudioScriptFile[] {
  const title = (customTitle || state.title || 'NEXORA 3D Project').trim();
  const safeProj = sanitizeIdentifier(title, 'NexoraUE5');
  const upperMacro = safeProj.toUpperCase() + '_API';
  const [pr, pg, pb] = hexToRgb01(state.primaryColor, [0.15, 0.48, 0.95]);
  const [ar, ag, ab] = hexToRgb01(state.accentColor, [0.14, 0.83, 0.93]);
  const speedCm = Math.round(Math.max(4, Math.min(28, Number(state.playerSpeed) || 12)) * 55);
  const sprintCm = Math.round(speedCm * 1.55);
  const armLength = state.cameraView === 'First-Person' ? 0 : state.cameraView === 'Isometric 3D' ? 1200 : state.cameraView === 'Chase Cam' ? 540 : 420;

  const buildCs = `using UnrealBuildTool;

public class ${safeProj} : ModuleRules
{
    public ${safeProj}(ReadOnlyTargetRules Target) : base(Target)
    {
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;

        PublicDependencyModuleNames.AddRange(new string[] {
            "Core",
            "CoreUObject",
            "Engine",
            "InputCore",
            "EnhancedInput",
            "UMG"
        });

        PrivateDependencyModuleNames.AddRange(new string[] { "Slate", "SlateCore" });
    }
}
`;

  const targetCs = `using UnrealBuildTool;
using System.Collections.Generic;

public class ${safeProj}Target : TargetRules
{
    public ${safeProj}Target(TargetInfo Target) : base(Target)
    {
        Type = TargetType.Game;
        DefaultBuildSettings = BuildSettingsVersion.V5;
        IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_4;
        ExtraModuleNames.Add("${safeProj}");
    }
}
`;

  const charH = `#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "NexoraCharacter.generated.h"

class USpringArmComponent;
class UCameraComponent;

UCLASS()
class ${upperMacro} ANexoraCharacter : public ACharacter
{
    GENERATED_BODY()

public:
    ANexoraCharacter();

protected:
    virtual void BeginPlay() override;
    virtual void Tick(float DeltaTime) override;
    virtual void SetupPlayerInputComponent(class UInputComponent* PlayerInputComponent) override;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Camera")
    USpringArmComponent* CameraBoom;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Camera")
    UCameraComponent* FollowCamera;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Movement")
    float WalkSpeed = ${speedCm}.0f;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Movement")
    float SprintSpeed = ${sprintCm}.0f;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Movement")
    float WorldHalfBound = 6000.0f;

    void MoveForward(float Value);
    void MoveRight(float Value);
    void StartSprint();
    void StopSprint();
};
`;

  const charCpp = `#include "NexoraCharacter.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/SpringArmComponent.h"

ANexoraCharacter::ANexoraCharacter()
{
    PrimaryActorTick.bCanEverTick = true;

    GetCapsuleComponent()->InitCapsuleSize(42.f, 96.f);

    bUseControllerRotationPitch = false;
    bUseControllerRotationYaw = false;
    bUseControllerRotationRoll = false;

    GetCharacterMovement()->bOrientRotationToMovement = true;
    GetCharacterMovement()->RotationRate = FRotator(0.0f, 540.0f, 0.0f);
    GetCharacterMovement()->JumpZVelocity = 620.f;
    GetCharacterMovement()->AirControl = 0.42f;
    GetCharacterMovement()->MaxWalkSpeed = WalkSpeed;
    GetCharacterMovement()->MinAnalogWalkSpeed = 20.f;
    GetCharacterMovement()->BrakingDecelerationWalking = 2000.f;

    CameraBoom = CreateDefaultSubobject<USpringArmComponent>(TEXT("CameraBoom"));
    CameraBoom->SetupAttachment(RootComponent);
    CameraBoom->TargetArmLength = ${armLength}.0f;
    CameraBoom->bUsePawnControlRotation = ${state.cameraView === 'Isometric 3D' ? 'false' : 'true'};
    CameraBoom->bEnableCameraLag = true;
    CameraBoom->CameraLagSpeed = 8.5f;
    CameraBoom->bEnableCameraRotationLag = true;
    CameraBoom->CameraRotationLagSpeed = 10.0f;
    ${state.cameraView === 'Isometric 3D' ? 'CameraBoom->SetRelativeRotation(FRotator(-45.f, 45.f, 0.f));' : ''}

    FollowCamera = CreateDefaultSubobject<UCameraComponent>(TEXT("FollowCamera"));
    FollowCamera->SetupAttachment(CameraBoom, USpringArmComponent::SocketName);
    FollowCamera->bUsePawnControlRotation = false;
}

void ANexoraCharacter::BeginPlay()
{
    Super::BeginPlay();
    UE_LOG(LogTemp, Log, TEXT("[NEXORA AI] ANexoraCharacter ready for ${title.replace(/"/g, '')}"));
}

void ANexoraCharacter::Tick(float DeltaTime)
{
    Super::Tick(DeltaTime);

    FVector Pos = GetActorLocation();
    Pos.X = FMath::Clamp(Pos.X, -WorldHalfBound, WorldHalfBound);
    Pos.Y = FMath::Clamp(Pos.Y, -WorldHalfBound, WorldHalfBound);
    SetActorLocation(Pos);
}

void ANexoraCharacter::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
    check(PlayerInputComponent);
    PlayerInputComponent->BindAction("Jump", IE_Pressed, this, &ACharacter::Jump);
    PlayerInputComponent->BindAction("Jump", IE_Released, this, &ACharacter::StopJumping);
    PlayerInputComponent->BindAction("Sprint", IE_Pressed, this, &ANexoraCharacter::StartSprint);
    PlayerInputComponent->BindAction("Sprint", IE_Released, this, &ANexoraCharacter::StopSprint);

    PlayerInputComponent->BindAxis("MoveForward", this, &ANexoraCharacter::MoveForward);
    PlayerInputComponent->BindAxis("MoveRight", this, &ANexoraCharacter::MoveRight);
    PlayerInputComponent->BindAxis("Turn", this, &APawn::AddControllerYawInput);
    PlayerInputComponent->BindAxis("LookUp", this, &APawn::AddControllerPitchInput);
}

void ANexoraCharacter::MoveForward(float Value)
{
    if (Controller && Value != 0.0f)
    {
        const FRotator YawRotation(0, Controller->GetControlRotation().Yaw, 0);
        const FVector Direction = FRotationMatrix(YawRotation).GetUnitAxis(EAxis::X);
        AddMovementInput(Direction, Value);
    }
}

void ANexoraCharacter::MoveRight(float Value)
{
    if (Controller && Value != 0.0f)
    {
        const FRotator YawRotation(0, Controller->GetControlRotation().Yaw, 0);
        const FVector Direction = FRotationMatrix(YawRotation).GetUnitAxis(EAxis::Y);
        AddMovementInput(Direction, Value);
    }
}

void ANexoraCharacter::StartSprint()
{
    GetCharacterMovement()->MaxWalkSpeed = SprintSpeed;
}

void ANexoraCharacter::StopSprint()
{
    GetCharacterMovement()->MaxWalkSpeed = WalkSpeed;
}
`;

  const modeH = `#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "NexoraGameMode.generated.h"

UCLASS()
class ${upperMacro} ANexoraGameMode : public AGameModeBase
{
    GENERATED_BODY()

public:
    ANexoraGameMode();

    UPROPERTY(BlueprintReadOnly, Category = "NEXORA|Score")
    int32 Score = 0;

    UPROPERTY(BlueprintReadOnly, Category = "NEXORA|Score")
    int32 Combo = 1;

    UFUNCTION(BlueprintCallable, Category = "NEXORA|Score")
    void AddScore(int32 Points);

    UFUNCTION(BlueprintCallable, Category = "NEXORA|Score")
    void ResetRun();
};
`;

  const modeCpp = `#include "NexoraGameMode.h"
#include "NexoraCharacter.h"
#include "Kismet/GameplayStatics.h"

ANexoraGameMode::ANexoraGameMode()
{
    DefaultPawnClass = ANexoraCharacter::StaticClass();
}

void ANexoraGameMode::AddScore(int32 Points)
{
    Score += Points * Combo;
    Combo = FMath::Clamp(Combo + 1, 1, 8);
    UE_LOG(LogTemp, Log, TEXT("[NEXORA AI] Score: %d (x%d)"), Score, Combo);
}

void ANexoraGameMode::ResetRun()
{
    Score = 0;
    Combo = 1;
    UGameplayStatics::OpenLevel(this, FName(*GetWorld()->GetName()), false);
}
`;

  const uePython = `"""
NEXORA AI — Unreal Engine 5.4+ Automated Level Builder
Run in UE5 Editor via: Tools -> Execute Python Script -> Scripts/build_ue5_level.py
"""
import math
import unreal

LEVEL_NAME = "/Game/Maps/${safeProj}_Main"
PRIMARY_COLOR = unreal.LinearColor(${pr}, ${pg}, ${pb}, 1.0)
ACCENT_COLOR = unreal.LinearColor(${ar}, ${ag}, ${ab}, 1.0)

def spawn_mesh(mesh_path, location, scale, label):
    actor_sys = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    mesh = unreal.EditorAssetLibrary.load_asset(mesh_path)
    actor = actor_sys.spawn_actor_from_class(unreal.StaticMeshActor, location)
    actor.set_actor_label(label)
    actor.set_actor_scale3d(scale)
    if mesh:
        actor.static_mesh_component.set_static_mesh(mesh)
    return actor

def build_level():
    actor_sys = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)

    # Ground plane
    spawn_mesh("/Engine/BasicShapes/Cube.Cube", unreal.Vector(0, 0, -25), unreal.Vector(140, 140, 0.5), "Nexora_Ground")

    # Lighting rig: Sunlight + SkyAtmosphere + Volumetric Fog
    sun = actor_sys.spawn_actor_from_class(unreal.DirectionalLight, unreal.Vector(0, 0, 800), unreal.Rotator(-42, 35, 0))
    sun.set_actor_label("Nexora_SunLight")
    sun.light_component.set_editor_property("intensity", 8.0)

    sky = actor_sys.spawn_actor_from_class(unreal.SkyLight, unreal.Vector(0, 0, 400))
    sky.set_actor_label("Nexora_SkyLight")

    actor_sys.spawn_actor_from_class(unreal.SkyAtmosphere, unreal.Vector(0, 0, 0))
    fog = actor_sys.spawn_actor_from_class(unreal.ExponentialHeightFog, unreal.Vector(0, 0, 100))
    fog.component.set_editor_property("fog_density", 0.012)

    # Landmarks around the arena
    for i in range(16):
        angle = (i / 16.0) * math.pi * 2.0
        radius = 1600.0 + (i % 3) * 900.0
        height = 4.0 + (i % 4) * 2.2
        loc = unreal.Vector(math.cos(angle) * radius, math.sin(angle) * radius, height * 50.0)
        spawn_mesh("/Engine/BasicShapes/Cylinder.Cylinder", loc, unreal.Vector(1.8, 1.8, height), f"Landmark_{i + 1}")

    # Collectible beacons
    for i in range(12):
        angle = (i / 12.0) * math.pi * 2.0 + 0.25
        radius = 1000.0 + (i % 2) * 750.0
        loc = unreal.Vector(math.cos(angle) * radius, math.sin(angle) * radius, 140.0)
        spawn_mesh("/Engine/BasicShapes/Sphere.Sphere", loc, unreal.Vector(0.85, 0.85, 0.85), f"Collectible_{i + 1}")

    # Player start
    ps = actor_sys.spawn_actor_from_class(unreal.PlayerStart, unreal.Vector(0, 0, 120))
    ps.set_actor_label("Nexora_PlayerStart")

    unreal.log("[NEXORA AI] Built Unreal Engine 5 level for ${title.replace(/"/g, '')}!")

if __name__ == "__main__":
    build_level()
`;

  const engineIni = `[/Script/Engine.RendererSettings]
r.DynamicGlobalIlluminationMethod=1
r.ReflectionMethod=1
r.Shadow.Virtual.Enable=1
r.Nanite.AllowMaskedMaterials=True
r.DefaultFeature.AutoExposure=True
r.DefaultFeature.MotionBlur=False
r.AntiAliasingMethod=4

[/Script/EngineSettings.GameMapsSettings]
GlobalDefaultGameMode=/Script/${safeProj}.NexoraGameMode

[/Script/AndroidRuntimeSettings.AndroidRuntimeSettings]
bSupportsVulkan=True
bBuildForArm64=True
MinSDKVersion=26
TargetSDKVersion=34
bPackageDataInsideApk=False
`;

  const readmeMd = `# ${title} — Unreal Engine 5.4+ Project Package

## Quick Setup
1. Open **Epic Games Launcher → Unreal Engine 5.4+** and create a **C++ Blank or Third-Person** project named \`${safeProj}\`.
2. Copy \`Source/\`, \`Config/\`, and \`Scripts/\` from this ZIP into your UE5 project folder.
3. Right-click \`${safeProj}.uproject\` → **Generate Visual Studio / Xcode project files**, then build the project.
4. In the Unreal Editor, open **Tools → Execute Python Script** and run \`Scripts/build_ue5_level.py\`.
5. Save the generated map, ensure \`NexoraGameMode\` is selected in **World Settings**, and press **Play**!

## Lumen, Nanite & Play Store Android Config
- \`Config/DefaultEngine.ini\` enables **Lumen GI**, **Virtual Shadow Maps**, **TSR anti-aliasing**, and **Android Vulkan ARM64** targeting SDK 34 for Google Play Console \`.aab\` uploads.

## Included Files
- \`Source/${safeProj}/${safeProj}.Build.cs\` — Module build rules with EnhancedInput & UMG
- \`Source/${safeProj}.Target.cs\` — Unreal 5.4 build target
- \`Source/${safeProj}/NexoraCharacter.h / .cpp\` — Smooth lagged ${state.cameraView} camera & CharacterMovement
- \`Source/${safeProj}/NexoraGameMode.h / .cpp\` — Score, combo & instant run reset
- \`Scripts/build_ue5_level.py\` — One-click Editor Python level generator
- \`Config/DefaultEngine.ini\` — Lumen / VSM / Android Vulkan settings
`;

  return [
    { path: `Source/${safeProj}/${safeProj}.Build.cs`, language: 'csharp', content: buildCs },
    { path: `Source/${safeProj}.Target.cs`, language: 'csharp', content: targetCs },
    { path: `Source/${safeProj}/NexoraCharacter.h`, language: 'cpp', content: charH },
    { path: `Source/${safeProj}/NexoraCharacter.cpp`, language: 'cpp', content: charCpp },
    { path: `Source/${safeProj}/NexoraGameMode.h`, language: 'cpp', content: modeH },
    { path: `Source/${safeProj}/NexoraGameMode.cpp`, language: 'cpp', content: modeCpp },
    { path: 'Scripts/build_ue5_level.py', language: 'python', content: uePython },
    { path: 'Config/DefaultEngine.ini', language: 'text', content: engineIni },
    { path: 'README_UNREAL5_SETUP.md', language: 'markdown', content: readmeMd },
  ];
}

export function buildEngineExportZipBlob(
  engine: 'unity' | 'unreal',
  state: UniversalProjectState,
  customTitle?: string
): Blob {
  const files =
    engine === 'unity'
      ? buildUnityProjectFiles({ ...state, engine: 'unity' }, customTitle)
      : buildUnreal5ProjectFiles({ ...state, engine: 'unreal' }, customTitle);
  return buildProjectZipBlob(files);
}
